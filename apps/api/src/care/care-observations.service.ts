import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { OBSERVATION_TYPES, type ObservationsRecorded, type ObservationType, type ObservationView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS, FLAG_NOTIFICATION_REPEAT_MINUTES, WEIGHT_LOSS_FLAG } from './constants/care.constants';
import { ListObservationsDto, RecordObservationsDto } from './dto/care-observation.dto';
import { toObservationView } from './helpers/care.mapper';
import { flagCustomReading, validateCustomReading } from './helpers/reading-category.helper';
import { flagObservation, recordedAtProblem, unitFor, validateObservationEntry, type ObservationEntryInput } from './helpers/observation.helper';

const DAY = 86_400_000;
const OBSERVATION_ENTITY = 'CareObservation';

/** Observations are written once and never edited: a correction is a new entry that names the one it corrects. */
@Injectable()
export class CareObservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
  ) {}

  async list(user: RequestUser, query: ListObservationsDto): Promise<Paginated<ObservationView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(await this.scope.records(user)),
      ...enumFilter(query.type, OBSERVATION_TYPES, 'type'),
      ...dateRangeFilter(query, 'recordedAt'),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.flagged === 'true' ? { isFlagged: true } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.careObservation.findMany({ where, orderBy: [{ recordedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.careObservation.count({ where }),
    ]);
    if (query.residentId && rows.length) await this.residents.log(user, query.residentId, CARE_ACCESS_ACTIONS.observationsViewed, `${rows.length} entries`);
    return Pagination.of(rows.map(toObservationView), total, query) as unknown as Paginated<ObservationView>;
  }

  /** Needs clinical:create only, so frontline staff can record without being able to read a resident's wider records. */
  async record(user: RequestUser, dto: RecordObservationsDto): Promise<ObservationsRecorded> {
    const resident = await this.residents.require(user, dto.residentId, 'clinical:create', CARED_FOR_RESIDENT_STATUSES);
    const now = new Date();
    const recordedAt = dto.recordedAt ? new Date(dto.recordedAt) : now;
    const timeProblem = recordedAtProblem(recordedAt, now);
    if (timeProblem) throw new BadRequestException(timeProblem);

    const categories = await this.categoriesFor(user.organisationId, resident.careHomeId, dto.entries.map((entry) => entry.categoryId));
    const entries: Array<ObservationEntryInput & { correctsObservationId?: string; categoryId?: string }> = dto.entries.map((entry) => ({
      type: (entry.categoryId ? 'OTHER' : entry.type) as ObservationType,
      categoryId: entry.categoryId,
      unit: entry.categoryId ? categories.get(entry.categoryId)?.unit ?? null : unitFor({ type: entry.type as ObservationType, unit: entry.unit }),
      valueNumber: entry.valueNumber ?? null,
      valueSecondary: entry.valueSecondary ?? null,
      valueText: entry.valueText?.trim() || null,
      correctsObservationId: entry.correctsObservationId,
    }));
    entries.forEach((entry, index) => {
      const category = entry.categoryId ? categories.get(entry.categoryId) : undefined;
      const problem = category ? validateCustomReading(category, entry) : validateObservationEntry(entry);
      if (problem) throw new BadRequestException(entries.length > 1 ? `Entry ${index + 1}: ${problem}` : problem);
    });
    const correctionIds = [...new Set(entries.map((entry) => entry.correctsObservationId).filter((id): id is string => !!id))];
    if (correctionIds.length) {
      const found = await this.prisma.careObservation.count({ where: { id: { in: correctionIds }, residentId: resident.id, organisationId: user.organisationId } });
      if (found !== correctionIds.length) throw new BadRequestException('The entry you are correcting was not found for this resident.');
    }

    const context = await this.contextFor(resident.id, user.organisationId, entries, recordedAt);
    const created = await this.prisma.$transaction(
      entries.map((entry) => {
        const category = entry.categoryId ? categories.get(entry.categoryId) : undefined;
        const flag = category ? flagCustomReading(category, entry.valueNumber) : flagObservation(entry, { recordedAt, fluidTotalToday: context.fluidTotalToday, weightHistory: context.weightHistory });
        const note = entry.correctsObservationId ? `Correction of entry ${entry.correctsObservationId}.${entry.valueText ? ` ${entry.valueText}` : ''}` : entry.valueText;
        return this.prisma.careObservation.create({
          data: {
            organisationId: user.organisationId,
            careHomeId: resident.careHomeId,
            residentId: resident.id,
            type: entry.type,
            unit: entry.unit ?? null,
            recordedAt,
            recordedById: user.id,
            recordedByName: user.name,
            valueNumber: entry.valueNumber,
            valueSecondary: entry.valueSecondary,
            valueText: note ?? null,
            note: entry.note?.trim() || null,
            categoryId: category?.id ?? null,
            categoryName: category?.name ?? null,
            isFlagged: flag.isFlagged,
            flagReason: flag.flagReason,
          },
        });
      }),
    );
    const flaggedCount = created.filter((row) => row.isFlagged).length;
    if (flaggedCount) await this.notifyLeads(user, resident);
    await this.auditLog.record(user, { action: 'care.observations.recorded', entityType: OBSERVATION_ENTITY, entityId: created[0]?.id, careHomeId: resident.careHomeId, metadata: { count: created.length, flagged: flaggedCount } });
    await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.observationsRecorded, `${created.length} ${created.length === 1 ? 'entry' : 'entries'}`);
    return { created: created.map(toObservationView), flaggedCount };
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** The home's own kinds of reading named by the entries. Each must be in use and apply to this home. */
  private async categoriesFor(organisationId: string, careHomeId: string, ids: Array<string | undefined>) {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (!wanted.length) return new Map<string, { id: string; name: string; unit: string | null; isNumeric: boolean; normalMin: number | null; normalMax: number | null }>();
    const rows = await this.prisma.careReadingCategory.findMany({ where: { id: { in: wanted }, organisationId, deletedAt: null, isActive: true, OR: [{ careHomeId: null }, { careHomeId }] } });
    if (rows.length !== wanted.length) throw new BadRequestException('That kind of reading is not in use in this care home.');
    return new Map(rows.map((row) => [row.id, row]));
  }

  /** What the flagging rules need from earlier records: the day's fluid so far and recent weights. */
  private async contextFor(residentId: string, organisationId: string, entries: ObservationEntryInput[], recordedAt: Date) {
    const fluidInBatch = entries.filter((entry) => entry.type === 'FLUID_INTAKE').reduce((sum, entry) => sum + (entry.valueNumber ?? 0), 0);
    let fluidTotalToday: number | undefined;
    if (entries.some((entry) => entry.type === 'FLUID_INTAKE')) {
      const dayStart = startOfUtcDay(recordedAt);
      const earlier = await this.prisma.careObservation.aggregate({ where: { organisationId, residentId, type: 'FLUID_INTAKE', recordedAt: { gte: dayStart, lt: new Date(dayStart.getTime() + DAY) } }, _sum: { valueNumber: true } });
      fluidTotalToday = (earlier._sum.valueNumber ?? 0) + fluidInBatch;
    }
    let weightHistory: Array<{ value: number; at: Date }> | undefined;
    if (entries.some((entry) => entry.type === 'WEIGHT')) {
      const rows = await this.prisma.careObservation.findMany({
        where: { organisationId, residentId, type: 'WEIGHT', valueNumber: { not: null }, recordedAt: { gte: new Date(recordedAt.getTime() - WEIGHT_LOSS_FLAG.sixMonthDays * DAY), lt: recordedAt } },
        select: { valueNumber: true, recordedAt: true },
      });
      weightHistory = rows.map((row) => ({ value: row.valueNumber as number, at: row.recordedAt }));
    }
    return { fluidTotalToday, weightHistory };
  }

  /** Tells the home's clinical leads, once an hour per resident at most, without saying what was found. */
  private async notifyLeads(user: RequestUser, resident: { id: string; reference: string; careHomeId: string }): Promise<void> {
    const link = `/care/residents/detail/?id=${resident.id}`;
    const leads = await this.residents.clinicalLeads(user.organisationId, resident.careHomeId, user.id);
    if (!leads.length) return;
    const since = new Date(Date.now() - FLAG_NOTIFICATION_REPEAT_MINUTES * 60_000);
    const recent = await this.prisma.notification.findMany({ where: { userId: { in: leads }, type: 'care.observation_flagged', link, createdAt: { gte: since } }, select: { userId: true } });
    const already = new Set(recent.map((row) => row.userId));
    await this.notifications.notify(user.organisationId, leads.filter((id) => !already.has(id)), { type: 'care.observation_flagged', title: 'A care observation needs attention', body: resident.reference, link });
  }
}
