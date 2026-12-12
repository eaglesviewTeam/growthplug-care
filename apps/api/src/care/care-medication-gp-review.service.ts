import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationGpReviewView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { RecordGpReviewDto } from './dto/medication-administration.dto';

const ENTITY = 'MedicationGpReview';

/** Staff write down that a GP reviewed a resident's medicine list. The GP has no login, so this is a note, not a sign-off. */
@Injectable()
export class CareMedicationGpReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, residentId: string): Promise<MedicationGpReviewView[]> {
    const resident = await this.requireResident(user, residentId);
    this.access.assertHome(user, 'medication:view', resident.careHomeId);
    const rows = await this.prisma.medicationGpReview.findMany({ where: { residentId, organisationId: user.organisationId as string }, orderBy: [{ reviewedOn: 'desc' }, { createdAt: 'desc' }], take: 20 });
    return rows.map((row) => ({ id: row.id, residentId: row.residentId, reviewedOn: row.reviewedOn.toISOString().slice(0, 10), gpName: row.gpName, note: row.note, recordedByName: (row.recordedBy as { name?: string }).name ?? 'Staff', recordedAt: row.createdAt.toISOString() }));
  }

  async record(user: RequestUser, residentId: string, dto: RecordGpReviewDto, now = new Date()): Promise<MedicationGpReviewView> {
    const resident = await this.requireResident(user, residentId);
    this.access.assertHome(user, 'medication:approve', resident.careHomeId);
    if (dto.reviewedOn > now.toISOString().slice(0, 10)) throw new BadRequestException('The review date cannot be in the future.');
    const gpName = dto.gpName.trim();
    if (!gpName) throw new BadRequestException('Enter the name of the GP.');
    const row = await this.prisma.medicationGpReview.create({
      data: { organisationId: user.organisationId as string, careHomeId: resident.careHomeId, residentId, reviewedOn: new Date(dto.reviewedOn), gpName, note: dto.note?.trim() || null, recordedBy: { id: user.id, name: user.name } },
    });
    await this.auditLog.record(user, { action: 'care.medication.gp_review_recorded', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { reviewedOn: dto.reviewedOn, gpName } });
    return { id: row.id, residentId, reviewedOn: dto.reviewedOn, gpName, note: row.note, recordedByName: user.name, recordedAt: row.createdAt.toISOString() };
  }

  private async requireResident(user: RequestUser, residentId: string) {
    const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: residentId }), select: { id: true, careHomeId: true } });
    if (!resident) throw new NotFoundException('That resident was not found.');
    return resident;
  }
}
