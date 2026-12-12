import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationScheduleView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ListSchedulesDto, SaveScheduleDto } from './dto/medication-administration.dto';
import { toScheduleView } from './helpers/medication-administration.mapper';

const ENTITY = 'MedicationSchedule';

/** When each medicine is due. Changing one is audited; the old times stay in the log. */
@Injectable()
export class CareMedicationSchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListSchedulesDto): Promise<MedicationScheduleView[]> {
    const rows = await this.prisma.medicationSchedule.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId as string, {}),
        ...this.access.homeFilter(user, 'medication:view'),
        ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
        ...(query.residentId ? { residentId: query.residentId } : {}),
        ...(query.includeInactive === 'true' ? {} : { isActive: true }),
      } as never,
      orderBy: { createdAt: 'asc' },
    });
    return this.withNames(rows);
  }

  async save(user: RequestUser, dto: SaveScheduleDto): Promise<MedicationScheduleView> {
    const medication = await this.prisma.residentMedication.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: dto.medicationId }) });
    if (!medication) throw new NotFoundException('That medicine was not found.');
    this.access.assertHome(user, 'medication:configure', medication.careHomeId);
    if (medication.stoppedAt) throw new BadRequestException('That medicine has been stopped, so it cannot be scheduled.');
    const isAsNeeded = dto.isAsNeeded ?? false;
    const times = isAsNeeded ? [] : [...new Set(dto.times ?? [])].sort();
    if (!isAsNeeded && !times.length) throw new BadRequestException('Add at least one time, or mark the medicine as needed.');
    if (dto.startsOn && dto.endsOn && dto.endsOn < dto.startsOn) throw new BadRequestException('The end date cannot be before the start date.');
    const data = {
      times,
      isAsNeeded,
      minGapMinutes: isAsNeeded ? dto.minGapMinutes ?? null : null,
      maxPerDay: isAsNeeded ? dto.maxPerDay ?? null : null,
      requiresWitness: dto.requiresWitness ?? false,
      beforeMinutes: dto.beforeMinutes ?? 60,
      afterMinutes: dto.afterMinutes ?? 60,
      missedAfterMinutes: dto.missedAfterMinutes ?? 240,
      startsOn: dto.startsOn ? new Date(dto.startsOn) : null,
      endsOn: dto.endsOn ? new Date(dto.endsOn) : null,
      isActive: dto.isActive ?? true,
    };
    const existing = await this.prisma.medicationSchedule.findFirst({ where: { medicationId: medication.id, isActive: true } });
    const row = existing
      ? await this.prisma.medicationSchedule.update({ where: { id: existing.id }, data })
      : await this.prisma.medicationSchedule.create({ data: { ...data, organisationId: user.organisationId as string, careHomeId: medication.careHomeId, residentId: medication.residentId, medicationId: medication.id, createdBy: { id: user.id, name: user.name } } });
    await this.auditLog.record(user, { action: existing ? 'care.medication.schedule_changed' : 'care.medication.schedule_created', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { medication: medication.name, before: existing ? { times: existing.times, isAsNeeded: existing.isAsNeeded, requiresWitness: existing.requiresWitness } : null, after: { times, isAsNeeded, requiresWitness: data.requiresWitness } } });
    return (await this.withNames([row]))[0];
  }

  async withNames(rows: Awaited<ReturnType<typeof this.prisma.medicationSchedule.findMany>>): Promise<MedicationScheduleView[]> {
    const [medications, residents] = await Promise.all([
      this.prisma.residentMedication.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.medicationId))] } }, select: { id: true, name: true, dose: true } }),
      this.prisma.resident.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.residentId))] } }, select: { id: true, firstName: true, lastName: true } }),
    ]);
    const medicationById = new Map(medications.map((row) => [row.id, row]));
    const residentById = new Map(residents.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    return rows.map((row) => toScheduleView(row, { medicationName: medicationById.get(row.medicationId)?.name ?? 'Medicine', dose: medicationById.get(row.medicationId)?.dose ?? null, residentName: residentById.get(row.residentId) ?? 'Resident' }));
  }
}
