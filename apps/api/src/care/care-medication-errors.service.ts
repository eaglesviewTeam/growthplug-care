import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationError } from '@growthplug-care/db';
import { GP_REVIEW_DUE_MONTHS } from '@growthplug-care/shared-types';
import type { GpReviewOverviewRow, MedicationErrorKind, MedicationErrorSeverity, MedicationErrorStatus, MedicationErrorView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ListMedicationErrorsDto, ReportMedicationErrorDto, ReviewMedicationErrorDto } from './dto/medication-error.dto';

const ENTITY = 'MedicationError';
const LINK = '/care/medication/reviews/';

/** Medicine errors reported for a senior to review, and which residents are due a GP review of their list. */
@Injectable()
export class CareMedicationErrorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: RequestUser, query: ListMedicationErrorsDto): Promise<MedicationErrorView[]> {
    const rows = await this.prisma.medicationError.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'medication:view'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.status ? { status: query.status } : {}) } as never,
      orderBy: [{ status: 'asc' }, { occurredAt: 'desc' }],
      take: 200,
    });
    return this.views(rows);
  }

  async report(user: RequestUser, dto: ReportMedicationErrorDto, now = new Date()): Promise<MedicationErrorView> {
    this.access.assertHome(user, 'medication:create', dto.careHomeId);
    if (new Date(dto.occurredAt) > now) throw new BadRequestException('The time it happened cannot be in the future.');
    if (dto.residentId && !(await this.prisma.resident.count({ where: { id: dto.residentId, organisationId: user.organisationId as string, careHomeId: dto.careHomeId } }))) throw new NotFoundException('That resident was not found in this home.');
    const row = await this.prisma.medicationError.create({
      data: { organisationId: user.organisationId as string, careHomeId: dto.careHomeId, residentId: dto.residentId ?? null, medicationId: dto.medicationId ?? null, kind: dto.kind, severity: dto.severity, occurredAt: new Date(dto.occurredAt), description: dto.description.trim(), actionTaken: dto.actionTaken?.trim() || null, reportedById: user.id, reportedByName: user.name },
    });
    await this.auditLog.record(user, { action: 'care.medication.error_reported', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { kind: row.kind, severity: row.severity } });
    const seniors = (await this.access.usersWithPermission(user.organisationId as string, 'medication:approve', row.careHomeId)).filter((id) => id !== user.id);
    // The notice never names the resident.
    await this.notifications.notify(row.organisationId, seniors, { type: 'care.medication_error', title: 'A medicine error has been reported', body: 'Open the medication reviews to read and review it.', link: LINK, careHomeId: row.careHomeId });
    return (await this.views([row]))[0];
  }

  async review(user: RequestUser, id: string, dto: ReviewMedicationErrorDto, now = new Date()): Promise<MedicationErrorView> {
    const row = await this.prisma.medicationError.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!row) throw new NotFoundException('That report was not found.');
    this.access.assertHome(user, 'medication:approve', row.careHomeId);
    if (row.status === 'REVIEWED') throw new BadRequestException('That report has already been reviewed.');
    if (row.reportedById === user.id) throw new BadRequestException('Someone else must review a report you made.');
    const updated = await this.prisma.medicationError.update({ where: { id }, data: { status: 'REVIEWED', reviewedById: user.id, reviewedByName: user.name, reviewNote: dto.reviewNote.trim(), reviewedAt: now } });
    await this.auditLog.record(user, { action: 'care.medication.error_reviewed', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId });
    return (await this.views([updated]))[0];
  }

  /** The newest GP review for each resident who has a medicine, and whether another is due. */
  async gpReviewOverview(user: RequestUser, careHomeId?: string, now = new Date()): Promise<GpReviewOverviewRow[]> {
    const medicines = await this.prisma.residentMedication.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'medication:view'), stoppedAt: null, ...(careHomeId ? { careHomeId } : {}) } as never,
      select: { residentId: true, careHomeId: true },
    });
    const residentIds = [...new Set(medicines.map((row) => row.residentId))];
    const [residents, reviews] = await Promise.all([
      this.prisma.resident.findMany({ where: { id: { in: residentIds } }, select: { id: true, firstName: true, lastName: true, careHomeId: true } }),
      this.prisma.medicationGpReview.findMany({ where: { residentId: { in: residentIds } }, orderBy: [{ reviewedOn: 'desc' }, { createdAt: 'desc' }] }),
    ]);
    const cutOff = new Date(now);
    cutOff.setMonth(cutOff.getMonth() - GP_REVIEW_DUE_MONTHS);
    return residents.map((resident) => {
      const latest = reviews.find((review) => review.residentId === resident.id);
      return { residentId: resident.id, residentName: `${resident.firstName} ${resident.lastName}`.trim(), careHomeId: resident.careHomeId, lastReviewedOn: latest ? latest.reviewedOn.toISOString().slice(0, 10) : null, gpName: latest?.gpName ?? null, isDue: !latest || latest.reviewedOn < cutOff };
    }).sort((a, b) => Number(b.isDue) - Number(a.isDue) || a.residentName.localeCompare(b.residentName));
  }

  private async views(rows: MedicationError[]): Promise<MedicationErrorView[]> {
    const [residents, medications] = await Promise.all([
      this.prisma.resident.findMany({ where: { id: { in: rows.map((row) => row.residentId).filter(Boolean) as string[] } }, select: { id: true, firstName: true, lastName: true } }),
      this.prisma.residentMedication.findMany({ where: { id: { in: rows.map((row) => row.medicationId).filter(Boolean) as string[] } }, select: { id: true, name: true } }),
    ]);
    const residentName = new Map(residents.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    const medicationName = new Map(medications.map((row) => [row.id, row.name]));
    return rows.map((row) => ({
      id: row.id, careHomeId: row.careHomeId, residentId: row.residentId, residentName: row.residentId ? residentName.get(row.residentId) ?? null : null, medicationName: row.medicationId ? medicationName.get(row.medicationId) ?? null : null,
      kind: row.kind as MedicationErrorKind, severity: row.severity as MedicationErrorSeverity, occurredAt: row.occurredAt.toISOString(), description: row.description, actionTaken: row.actionTaken, status: row.status as MedicationErrorStatus,
      reportedByName: row.reportedByName, reviewedByName: row.reviewedByName, reviewNote: row.reviewNote, reviewedAt: row.reviewedAt?.toISOString() ?? null,
    }));
  }
}
