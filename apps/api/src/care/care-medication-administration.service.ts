import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationAdministration, MedicationSchedule } from '@growthplug-care/db';
import { REPEATED_REFUSAL_LIMIT, hasPermission } from '@growthplug-care/shared-types';
import type { DoseOutcome, DoseReason, DoseRecordView, DueDose, MedicationChart, MedicationDueResponse, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ChartQueryDto, CorrectDoseDto, DueDosesQueryDto, RecordDoseDto } from './dto/medication-administration.dto';
import { renderMedicationChartPdf } from './helpers/medication-chart-pdf.helper';
import { toDoseRecord } from './helpers/medication-administration.mapper';
import { doseStatus, dueSlots, hasRepeatedRefusals, isOutsideWindow, isTooEarly, localDay, prnWarnings } from './helpers/medication-schedule.helper';
import { CareMedicationSchedulesService } from './care-medication-schedules.service';

const ENTITY = 'MedicationAdministration';
const DEFAULT_TIMEZONE = 'Europe/London';
const ON_SHIFT_HOURS = 24;

/** Records and shows doses. Entries are only added: nothing here updates or deletes one. */
@Injectable()
export class CareMedicationAdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly schedules: CareMedicationSchedulesService,
    private readonly notifications: NotificationsService,
  ) {}

  /** What is due on a day, with what has been done about each dose. */
  async due(user: RequestUser, query: DueDosesQueryDto, now = new Date()): Promise<MedicationDueResponse> {
    const schedules = await this.prisma.medicationSchedule.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'medication:view'), isActive: true, ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.residentId ? { residentId: query.residentId } : {}) } as never,
    });
    const zones = await this.zones(user, schedules);
    const views = await this.schedules.withNames(schedules);
    const viewById = new Map(views.map((view) => [view.id, view]));
    const medicationRows = await this.prisma.residentMedication.findMany({ where: { id: { in: schedules.map((row) => row.medicationId) } }, select: { id: true, route: true } });
    const routeById = new Map(medicationRows.map((row) => [row.id, row.route]));
    const doses: DueDose[] = [];
    const scheduled = schedules.filter((row) => !row.isAsNeeded);
    const records = await this.currentRecords(scheduled.map((row) => row.id));
    for (const schedule of scheduled) {
      const zone = zones.get(schedule.careHomeId) ?? DEFAULT_TIMEZONE;
      const day = query.date ?? localDay(now, zone);
      for (const dueAt of dueSlots(schedule.times, day, zone, schedule.startsOn?.toISOString().slice(0, 10) ?? null, schedule.endsOn?.toISOString().slice(0, 10) ?? null)) {
        const record = records.get(`${schedule.id}|${dueAt.toISOString()}`) ?? null;
        const view = viewById.get(schedule.id);
        if (!view) continue;
        doses.push({ key: `${schedule.id}|${dueAt.toISOString()}`, scheduleId: schedule.id, medicationId: schedule.medicationId, medicationName: view.medicationName, dose: view.dose, route: routeById.get(schedule.medicationId) ?? null, residentId: schedule.residentId, residentName: view.residentName, careHomeId: schedule.careHomeId, dueAt: dueAt.toISOString(), status: doseStatus(dueAt, now, schedule, (record?.outcome as DoseOutcome) ?? null), requiresWitness: schedule.requiresWitness, record: record ? toDoseRecord(record, new Set()) : null });
      }
    }
    doses.sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.residentName.localeCompare(b.residentName));
    return {
      date: query.date ?? localDay(now, [...zones.values()][0] ?? DEFAULT_TIMEZONE),
      timezone: [...zones.values()][0] ?? DEFAULT_TIMEZONE,
      doses,
      asNeeded: views.filter((view) => view.isAsNeeded),
      permissions: { canRecord: this.can(user, 'medication:create', query.careHomeId), canWitness: this.can(user, 'medication:approve', query.careHomeId), canConfigure: this.can(user, 'medication:configure', query.careHomeId) },
    };
  }

  /** Records one dose. The server sets the time and the person; the device cannot. */
  async record(user: RequestUser, dto: RecordDoseDto, now = new Date()): Promise<{ record: DoseRecordView; warnings: string[] }> {
    const schedule = await this.requireSchedule(user, dto.scheduleId);
    this.access.assertHome(user, 'medication:create', schedule.careHomeId);
    const outcome = dto.outcome as DoseOutcome;
    this.checkReason(outcome, dto.reason, dto.note);
    const isLateEntry = dto.isLateEntry === true;
    if (isLateEntry) this.access.assertHome(user, 'medication:approve', schedule.careHomeId);
    else await this.assertOnShift(user, schedule.careHomeId, now);

    let dueAt: Date | null = null;
    let isLate = false;
    const warnings: string[] = [];
    if (schedule.isAsNeeded) {
      if (outcome === 'GIVEN') {
        const warned = await this.prnCheck(schedule, now);
        warnings.push(...warned);
        if (warned.length && !(dto.acknowledgeWarnings && dto.note?.trim())) throw new BadRequestException(`${warned.join(' ')} To give it anyway, confirm and write a note saying why.`);
        if (!dto.note?.trim()) throw new BadRequestException('Write why this as-needed dose was given.');
      }
    } else {
      dueAt = await this.requireSlot(user, schedule, dto.dueAt);
      if ((await this.currentFor(schedule.id, dueAt))) throw new BadRequestException('That dose already has a record. Correct it instead.');
      if (!isLateEntry && isTooEarly(dueAt, now, schedule)) throw new BadRequestException('It is too early to give this dose.');
      isLate = isOutsideWindow(dueAt, now, schedule);
      if (isLate && !dto.note?.trim()) throw new BadRequestException('This dose is outside its time window. Write a note saying why.');
    }
    const witness = await this.witnessFor(user, schedule, outcome, dto.witnessUserId);
    const row = await this.prisma.medicationAdministration.create({
      data: { organisationId: user.organisationId as string, careHomeId: schedule.careHomeId, residentId: schedule.residentId, medicationId: schedule.medicationId, scheduleId: schedule.id, dueAt, outcome, reason: dto.reason ?? null, note: dto.note?.trim() || null, doseGiven: outcome === 'GIVEN' ? dto.doseGiven?.trim() || null : null, effect: dto.effect?.trim() || null, recordedById: user.id, recordedByName: user.name, witnessId: witness?.id ?? null, witnessName: witness?.name ?? null, isLate, isLateEntry, deviceInfo: dto.deviceInfo ?? null },
    });
    await this.auditLog.record(user, { action: `care.medication.${outcome.toLowerCase()}`, entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { residentId: row.residentId, medicationId: row.medicationId, dueAt: dueAt?.toISOString() ?? null, isLate, isLateEntry, witness: witness?.name ?? null } });
    await this.alertSeniors(schedule, outcome, isLate);
    return { record: toDoseRecord(row, new Set()), warnings };
  }

  /** Refusals, doses not given and late doses go to the seniors on the home. Three refusals in a row are raised as their own notice. */
  private async alertSeniors(schedule: MedicationSchedule, outcome: DoseOutcome, isLate: boolean): Promise<void> {
    const kind = outcome === 'REFUSED' ? 'refused' : outcome === 'NOT_GIVEN' ? 'not given' : isLate ? 'late' : null;
    if (!kind) return;
    const link = `/care/medication/chart/?id=${schedule.residentId}`;
    const seniors = await this.access.usersWithPermission(schedule.organisationId, 'medication:approve', schedule.careHomeId);
    // Notices never name the resident; the link opens their chart.
    await this.notifications.notify(schedule.organisationId, seniors, { type: `care.medication_${kind.replace(' ', '_')}`, title: `A dose was ${kind}`, body: '', link, careHomeId: schedule.careHomeId });
    if (outcome !== 'REFUSED' || schedule.isAsNeeded) return;
    const recent = await this.prisma.medicationAdministration.findMany({ where: { scheduleId: schedule.id, correctsId: null, dueAt: { not: null } }, orderBy: { dueAt: 'desc' }, take: REPEATED_REFUSAL_LIMIT, select: { outcome: true } });
    if (hasRepeatedRefusals(recent.map((row) => row.outcome as DoseOutcome))) await this.notifications.notify(schedule.organisationId, seniors, { type: 'care.medication_repeated_refusals', title: 'A medicine has been refused several times in a row', body: '', link, careHomeId: schedule.careHomeId });
  }

  /** A correction is a new entry. The old one stays, marked as replaced. */
  async correct(user: RequestUser, id: string, dto: CorrectDoseDto): Promise<DoseRecordView> {
    const original = await this.prisma.medicationAdministration.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!original) throw new NotFoundException('That record was not found.');
    this.access.assertHome(user, 'medication:approve', original.careHomeId);
    if (!dto.correctionReason.trim()) throw new BadRequestException('Say why the record is being corrected.');
    if (await this.prisma.medicationAdministration.findFirst({ where: { correctsId: id }, select: { id: true } })) throw new BadRequestException('That record has already been corrected. Correct the newer one.');
    const outcome = dto.outcome as DoseOutcome;
    this.checkReason(outcome, dto.reason, dto.note);
    const schedule = original.scheduleId ? await this.prisma.medicationSchedule.findFirst({ where: { id: original.scheduleId } }) : null;
    const witness = schedule ? await this.witnessFor(user, schedule, outcome, dto.witnessUserId) : null;
    const row = await this.prisma.medicationAdministration.create({
      data: { organisationId: original.organisationId, careHomeId: original.careHomeId, residentId: original.residentId, medicationId: original.medicationId, scheduleId: original.scheduleId, dueAt: original.dueAt, outcome, reason: dto.reason ?? null, note: dto.note?.trim() || null, doseGiven: outcome === 'GIVEN' ? dto.doseGiven?.trim() || null : null, effect: dto.effect?.trim() || null, recordedById: user.id, recordedByName: user.name, witnessId: witness?.id ?? null, witnessName: witness?.name ?? null, isLate: original.isLate, isLateEntry: true, correctsId: original.id, correctionReason: dto.correctionReason.trim(), deviceInfo: dto.deviceInfo ?? null },
    });
    await this.auditLog.record(user, { action: 'care.medication.corrected', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { corrects: original.id, from: original.outcome, to: outcome, reason: dto.correctionReason.trim() } });
    return toDoseRecord(row, new Set());
  }

  /** A resident's chart for a range of days. Looking at it is logged. */
  async chart(user: RequestUser, residentId: string, query: ChartQueryDto, now = new Date()): Promise<MedicationChart> {
    const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: residentId }), select: { id: true, firstName: true, lastName: true, careHomeId: true } });
    if (!resident) throw new NotFoundException('That resident was not found.');
    this.access.assertHome(user, 'medication:view', resident.careHomeId);
    if (query.to < query.from) throw new BadRequestException('The end date cannot be before the start date.');
    const span = (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000;
    if (span > 31) throw new BadRequestException('Choose 31 days or fewer.');
    const schedules = await this.prisma.medicationSchedule.findMany({ where: { residentId, organisationId: user.organisationId as string } });
    const zones = await this.zones(user, schedules);
    const views = new Map((await this.schedules.withNames(schedules)).map((view) => [view.id, view]));
    const records = await this.currentRecords(schedules.filter((row) => !row.isAsNeeded).map((row) => row.id));
    const doses: DueDose[] = [];
    for (const schedule of schedules.filter((row) => !row.isAsNeeded)) {
      const zone = zones.get(schedule.careHomeId) ?? DEFAULT_TIMEZONE;
      for (let time = Date.parse(query.from); time <= Date.parse(query.to); time += 86_400_000) {
        const day = new Date(time).toISOString().slice(0, 10);
        for (const dueAt of dueSlots(schedule.times, day, zone, schedule.startsOn?.toISOString().slice(0, 10) ?? null, schedule.endsOn?.toISOString().slice(0, 10) ?? null)) {
          const record = records.get(`${schedule.id}|${dueAt.toISOString()}`) ?? null;
          const view = views.get(schedule.id);
          if (!view) continue;
          doses.push({ key: `${schedule.id}|${dueAt.toISOString()}`, scheduleId: schedule.id, medicationId: schedule.medicationId, medicationName: view.medicationName, dose: view.dose, route: null, residentId, residentName: view.residentName, careHomeId: schedule.careHomeId, dueAt: dueAt.toISOString(), status: doseStatus(dueAt, now, schedule, (record?.outcome as DoseOutcome) ?? null), requiresWitness: schedule.requiresWitness, record: record ? toDoseRecord(record, new Set()) : null });
        }
      }
    }
    doses.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const asNeededIds = schedules.filter((row) => row.isAsNeeded).map((row) => row.id);
    const asNeeded = asNeededIds.length ? await this.prisma.medicationAdministration.findMany({ where: { scheduleId: { in: asNeededIds }, recordedAt: { gte: new Date(`${query.from}T00:00:00Z`), lt: new Date(Date.parse(query.to) + 86_400_000) } }, orderBy: { recordedAt: 'asc' } }) : [];
    const superseded = new Set(asNeeded.map((row) => row.correctsId).filter((value): value is string => !!value));
    await this.auditLog.record(user, { action: 'care.medication.chart_viewed', entityType: ENTITY, entityId: residentId, careHomeId: resident.careHomeId, metadata: { from: query.from, to: query.to } });
    return { residentId, residentName: `${resident.firstName} ${resident.lastName}`.trim(), from: query.from, to: query.to, timezone: zones.get(resident.careHomeId) ?? DEFAULT_TIMEZONE, doses, asNeededRecords: asNeeded.map((row) => ({ ...toDoseRecord(row, superseded), medicationName: views.get(row.scheduleId ?? '')?.medicationName ?? 'Medicine' })) };
  }

  /** The chart as a PDF. Needs the export permission, and is logged. */
  async chartPdf(user: RequestUser, residentId: string, query: ChartQueryDto): Promise<Buffer> {
    const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: residentId }), select: { careHomeId: true } });
    if (!resident) throw new NotFoundException('That resident was not found.');
    this.access.assertHome(user, 'medication:export', resident.careHomeId);
    const chart = await this.chart(user, residentId, query);
    const [home, organisation] = await Promise.all([
      this.prisma.careHome.findFirst({ where: { id: resident.careHomeId }, select: { name: true } }),
      this.prisma.organisation.findFirst({ where: { id: user.organisationId as string }, select: { legalName: true, tradingName: true } }),
    ]);
    await this.auditLog.record(user, { action: 'care.medication.chart_exported', entityType: ENTITY, entityId: residentId, careHomeId: resident.careHomeId, metadata: { from: query.from, to: query.to } });
    return renderMedicationChartPdf({ organisationName: organisation?.tradingName ?? organisation?.legalName ?? 'Organisation', homeName: home?.name ?? null, chart, printedBy: user.name, printedAt: new Date() });
  }

  /** Who can check a dose with the carer at a home, apart from the carer. */
  async witnesses(user: RequestUser, careHomeId: string): Promise<{ id: string; name: string }[]> {
    this.access.assertHome(user, 'medication:create', careHomeId);
    const ids = (await this.access.usersWithPermission(user.organisationId as string, 'medication:approve', careHomeId)).filter((id) => id !== user.id);
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids }, organisationId: user.organisationId as string }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return rows.map((row) => ({ id: row.id, name: row.displayName }));
  }

  /** Residents with three refusals in a row of the same medicine. */
  async repeatedRefusals(user: RequestUser): Promise<{ residentId: string; residentName: string; medicationName: string }[]> {
    const schedules = await this.prisma.medicationSchedule.findMany({ where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'medication:approve'), isActive: true, isAsNeeded: false } as never });
    const views = await this.schedules.withNames(schedules);
    const flagged: { residentId: string; residentName: string; medicationName: string }[] = [];
    for (const view of views) {
      const recent = await this.prisma.medicationAdministration.findMany({ where: { scheduleId: view.id, correctsId: null }, orderBy: { dueAt: 'desc' }, take: 3, select: { outcome: true } });
      if (hasRepeatedRefusals(recent.map((row) => row.outcome as DoseOutcome))) flagged.push({ residentId: view.residentId, residentName: view.residentName, medicationName: view.medicationName });
    }
    return flagged;
  }

  private can(user: RequestUser, key: 'medication:create' | 'medication:approve' | 'medication:configure', careHomeId?: string): boolean {
    return careHomeId ? hasPermission(user.access, key, careHomeId) : user.access.organisation.includes(key) || Object.values(user.access.homes).some((keys) => keys.includes(key));
  }

  private checkReason(outcome: DoseOutcome, reason: string | undefined, note: string | undefined): void {
    if (outcome === 'GIVEN') return;
    if (!reason) throw new BadRequestException('Choose a reason.');
    if ((reason as DoseReason) === 'OTHER' && !note?.trim()) throw new BadRequestException('Write a note when the reason is something else.');
  }

  private async requireSchedule(user: RequestUser, id: string): Promise<MedicationSchedule> {
    const schedule = await this.prisma.medicationSchedule.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id, isActive: true }) });
    if (!schedule) throw new NotFoundException('That medicine schedule was not found.');
    return schedule;
  }

  private async requireSlot(user: RequestUser, schedule: MedicationSchedule, dueAt: string | undefined): Promise<Date> {
    if (!dueAt) throw new BadRequestException('Say which dose this is for.');
    const due = new Date(dueAt);
    const zone = (await this.zones(user, [schedule])).get(schedule.careHomeId) ?? DEFAULT_TIMEZONE;
    const slots = dueSlots(schedule.times, localDay(due, zone), zone, schedule.startsOn?.toISOString().slice(0, 10) ?? null, schedule.endsOn?.toISOString().slice(0, 10) ?? null);
    const match = slots.find((slot) => slot.getTime() === due.getTime());
    if (!match) throw new BadRequestException('That is not a scheduled time for this medicine.');
    return match;
  }

  private async assertOnShift(user: RequestUser, careHomeId: string, now: Date): Promise<void> {
    const since = new Date(now.getTime() - ON_SHIFT_HOURS * 3_600_000);
    const clocked = await this.prisma.attendanceRecord.findFirst({ where: { userId: user.id, careHomeId, clockInAt: { gte: since, lte: now }, clockOutAt: null }, select: { id: true } });
    if (!clocked) throw new ForbiddenException('Clock in at this home before you record a dose. A manager can add a late entry.');
  }

  private async witnessFor(user: RequestUser, schedule: MedicationSchedule, outcome: DoseOutcome, witnessUserId?: string): Promise<{ id: string; name: string } | null> {
    if (!schedule.requiresWitness || outcome !== 'GIVEN') return null;
    if (!witnessUserId) throw new BadRequestException('This medicine needs a second person to check it. Choose who checked it.');
    if (witnessUserId === user.id) throw new BadRequestException('The person who checks the dose must be someone else.');
    const allowed = await this.access.usersWithPermission(user.organisationId as string, 'medication:approve', schedule.careHomeId);
    if (!allowed.includes(witnessUserId)) throw new BadRequestException('That person is not allowed to check doses at this home.');
    const witness = await this.prisma.user.findFirst({ where: { id: witnessUserId, organisationId: user.organisationId as string }, select: { id: true, displayName: true } });
    if (!witness) throw new BadRequestException('That person was not found.');
    return { id: witness.id, name: witness.displayName };
  }

  private async prnCheck(schedule: MedicationSchedule, now: Date): Promise<string[]> {
    const zone = (await this.zones({ organisationId: schedule.organisationId } as RequestUser, [schedule])).get(schedule.careHomeId) ?? DEFAULT_TIMEZONE;
    const dayStart = new Date(`${localDay(now, zone)}T00:00:00Z`);
    const given = await this.prisma.medicationAdministration.findMany({ where: { scheduleId: schedule.id, outcome: 'GIVEN', recordedAt: { gte: new Date(dayStart.getTime() - 14 * 3_600_000) } }, select: { recordedAt: true, id: true } });
    const corrected = new Set((await this.prisma.medicationAdministration.findMany({ where: { correctsId: { in: given.map((row) => row.id) } }, select: { correctsId: true } })).map((row) => row.correctsId));
    const today = given.filter((row) => !corrected.has(row.id) && localDay(row.recordedAt, zone) === localDay(now, zone));
    return prnWarnings({ now, previousGivenAt: today.map((row) => row.recordedAt), minGapMinutes: schedule.minGapMinutes, maxPerDay: schedule.maxPerDay });
  }

  /** The entry now standing for each dose: the newest one that nothing has corrected. */
  private async currentRecords(scheduleIds: string[]): Promise<Map<string, MedicationAdministration>> {
    const map = new Map<string, MedicationAdministration>();
    if (!scheduleIds.length) return map;
    const rows = await this.prisma.medicationAdministration.findMany({ where: { scheduleId: { in: scheduleIds }, dueAt: { not: null } }, orderBy: { recordedAt: 'asc' } });
    const corrected = new Set(rows.map((row) => row.correctsId).filter((value): value is string => !!value));
    for (const row of rows) if (!corrected.has(row.id) && row.dueAt) map.set(`${row.scheduleId}|${row.dueAt.toISOString()}`, row);
    return map;
  }

  private async currentFor(scheduleId: string, dueAt: Date): Promise<boolean> {
    const rows = await this.prisma.medicationAdministration.findMany({ where: { scheduleId, dueAt }, select: { id: true, correctsId: true } });
    const corrected = new Set(rows.map((row) => row.correctsId));
    return rows.some((row) => !corrected.has(row.id));
  }

  private async zones(user: RequestUser, schedules: { careHomeId: string }[]): Promise<Map<string, string>> {
    const ids = [...new Set(schedules.map((row) => row.careHomeId))];
    const [homes, organisation] = await Promise.all([
      this.prisma.careHome.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }),
      this.prisma.organisation.findFirst({ where: { id: user.organisationId as string }, select: { timezone: true } }),
    ]);
    return new Map(homes.map((home) => [home.id, home.timezone ?? organisation?.timezone ?? DEFAULT_TIMEZONE]));
  }
}
