import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import type { Readable } from 'stream';
import { PrismaService, type Evidence } from '@growthplug-care/db';
import { CQC_DOMAINS, VERIFICATION_STATUSES, hasPermission, type EvidenceView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { evidenceVisibilityFilter, canReadEvidenceFor, RESTRICTED_EVIDENCE_TYPE } from './helpers/restricted-evidence.helper';
import { ComplianceTrailService } from '../activity/compliance-trail.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { STORAGE_PROVIDER, type StorageProvider } from '../storage/interfaces/storage-provider.interface';
import { ALLOWED_EVIDENCE_TYPES, MAX_UPLOAD_BYTES } from './constants/evidence.constants';
import { ListEvidenceDto, UploadEvidenceDto, VerifyEvidenceDto } from './dto/evidence.dto';

export interface UploadedFileInput {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/** The single place files are stored and retrieved, so every module shares the same security checks. */
@Injectable()
export class EvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly trail: ComplianceTrailService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    @Optional() private readonly events?: EventEmitter2,
  ) {}

  async upload(user: RequestUser, file: UploadedFileInput | undefined, dto: UploadEvidenceDto): Promise<EvidenceView> {
    if (!file) throw new BadRequestException('Choose a file to upload.');
    this.assertFileAllowed(file);
    const careHomeId = await this.resolveHome(user, dto);
    // Carers add photo evidence to the care they record; that is covered by their care permission, not the evidence register's.
    if (dto.linkedEntityType !== 'CareRecord' && dto.linkedEntityType !== 'ShiftClocking' && dto.linkedEntityType !== 'StaffForm') this.access.assertHome(user, 'evidence:create', careHomeId);

    const key = `${user.organisationId}/${new Date().getUTCFullYear()}/${randomUUID()}`;
    await this.storage.save(key, file.buffer);
    const row = await this.prisma.evidence.create({
      data: {
        organisationId: user.organisationId,
        careHomeId,
        title: dto.title,
        category: dto.category,
        description: dto.description,
        fileName: sanitiseFileName(file.originalname),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey: key,
        linkedEntityType: dto.linkedEntityType,
        linkedEntityId: dto.linkedEntityId,
        source: dto.source ?? 'Upload',
        domains: (dto.domains ? dto.domains.split(',').map((entry) => entry.trim()).filter((entry) => CQC_DOMAINS.includes(entry as never)) : []) as never,
        uploadedById: user.id,
        capturedAt: dto.capturedAt ? new Date(dto.capturedAt) : null,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        evidenceDate: dto.evidenceDate ? new Date(dto.evidenceDate) : null,
        validFrom: dto.validFrom ? new Date(dto.validFrom) : null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: 'evidence.uploaded', entityType: 'Evidence', entityId: row.id, careHomeId });
    await this.copyToOtherHomes(user, row, dto);
    await this.trail.forEvidence(user, row.linkedEntityType, row.linkedEntityId, `Evidence added: ${row.title}`);
    // Listeners run outside this request (async), so a failure there can never fail the upload.
    this.events?.emit('evidence.uploaded', { evidenceId: row.id, organisationId: row.organisationId });
    return this.toView(row, new Map([[user.id, user.name]]));
  }

  async list(user: RequestUser, query: ListEvidenceDto): Promise<Paginated<EvidenceView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.visibleHomes(user),
      ...evidenceVisibilityFilter((key) => this.access.scope(user, key)),
      ...(query.linkedEntityType ? { linkedEntityType: query.linkedEntityType } : {}),
      ...(query.linkedEntityId ? { linkedEntityId: query.linkedEntityId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...enumFilter(query.status, VERIFICATION_STATUSES, 'verificationStatus'),
      ...searchFilter(query.search, ['title', 'fileName', 'category']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.evidence.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.evidence.count({ where }),
    ]);
    if (query.linkedEntityType === RESTRICTED_EVIDENCE_TYPE && query.linkedEntityId) await this.recordSafeguardingAccess(user, query.linkedEntityId, 'EVIDENCE_VIEWED');
    if (query.linkedEntityType === 'Resident' && query.linkedEntityId) await this.recordResidentAccess(user, query.linkedEntityId, 'EVIDENCE_VIEWED');
    const names = await this.userNames(rows.flatMap((row) => [row.uploadedById, row.verifiedById]));
    return Pagination.of(rows.map((row) => this.toView(row, names)), total, query) as unknown as Paginated<EvidenceView>;
  }

  async download(user: RequestUser, id: string): Promise<{ stream: Readable; fileName: string; mimeType: string }> {
    const row = await this.requireVisible(user, id);
    const stream = await this.storage.read(row.storageKey);
    if (row.linkedEntityType === RESTRICTED_EVIDENCE_TYPE && row.linkedEntityId) await this.recordSafeguardingAccess(user, row.linkedEntityId, 'EVIDENCE_DOWNLOADED');
    if (row.linkedEntityType === 'Resident' && row.linkedEntityId) await this.recordResidentAccess(user, row.linkedEntityId, 'EVIDENCE_DOWNLOADED');
    await this.audit.record(user, { action: 'evidence.downloaded', entityType: 'Evidence', entityId: id, careHomeId: row.careHomeId });
    return { stream, fileName: row.fileName, mimeType: row.mimeType };
  }

  async verify(user: RequestUser, id: string, dto: VerifyEvidenceDto): Promise<EvidenceView> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'evidence:verify', row.careHomeId);
    if (row.uploadedById === user.id) throw new ForbiddenException('Evidence must be verified by someone other than the person who uploaded it.');
    const updated = await this.prisma.evidence.update({
      where: { id },
      data: {
        verificationStatus: dto.status,
        verifiedById: dto.status === 'PENDING' ? null : user.id,
        verifiedAt: dto.status === 'PENDING' ? null : new Date(),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: `evidence.${dto.status.toLowerCase()}`, entityType: 'Evidence', entityId: id, careHomeId: row.careHomeId });
    return this.toView(updated, await this.userNames([updated.uploadedById, updated.verifiedById]));
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.requireVisible(user, id);
    this.access.assertHome(user, 'evidence:archive', row.careHomeId);
    await this.prisma.evidence.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.audit.record(user, { action: 'evidence.archived', entityType: 'Evidence', entityId: id, careHomeId: row.careHomeId });
    await this.trail.forEvidence(user, row.linkedEntityType, row.linkedEntityId, `Evidence removed: ${row.title}`);
  }

  /** Opening or adding a safeguarding file is written to that case's own access history. */
  private async recordSafeguardingAccess(user: RequestUser, caseId: string, action: 'EVIDENCE_VIEWED' | 'EVIDENCE_DOWNLOADED' | 'EVIDENCE_ADDED') {
    await this.prisma.safeguardingAccessEntry.create({ data: { organisationId: user.organisationId, caseId, userId: user.id, userName: user.name, action } });
  }

  /** Opening or adding a resident's file is written to that resident's own access history. */
  private async recordResidentAccess(user: RequestUser, residentId: string, action: 'EVIDENCE_VIEWED' | 'EVIDENCE_DOWNLOADED' | 'EVIDENCE_ADDED') {
    await this.prisma.residentAccessEntry.create({ data: { organisationId: user.organisationId, residentId, userId: user.id, userName: user.name, action } });
  }

  /** Evidence not tied to a home needs organisation-wide view rights. */
  visibleHomes(user: RequestUser) {
    const scope = this.access.scope(user, 'evidence:view');
    if (scope.all) return {};
    return { careHomeId: { in: scope.homeIds } };
  }

  private async requireVisible(user: RequestUser, id: string) {
    const row = await this.prisma.evidence.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.visibleHomes(user) } });
    if (!row || !canReadEvidenceFor(row, (key) => this.access.scope(user, key))) throw new NotFoundException('Evidence not found.');
    return row;
  }

  /** A linked record decides the home, so a file cannot be filed under a home the record does not belong to. */
  /** The same file filed against more homes shares the stored file; each home gets its own record to verify. */
  private async copyToOtherHomes(user: RequestUser, row: Evidence, dto: UploadEvidenceDto): Promise<void> {
    if (!dto.careHomeIds || dto.linkedEntityType) return;
    const homes = [...new Set(dto.careHomeIds.split(',').map((entry) => entry.trim()).filter((entry) => entry && entry !== row.careHomeId))];
    if (!homes.length) return;
    const found = await this.prisma.careHome.findMany({ where: { id: { in: homes }, organisationId: user.organisationId }, select: { id: true } });
    if (found.length !== homes.length) throw new BadRequestException('One of the care homes you chose was not found.');
    for (const home of homes) this.access.assertHome(user, 'evidence:create', home);
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...copy } = row;
    await this.prisma.evidence.createMany({ data: homes.map((home) => ({ ...copy, careHomeId: home, createdBy: copy.createdBy ?? undefined, updatedBy: undefined, deletedBy: undefined })) as never });
  }

  private async resolveHome(user: RequestUser, dto: UploadEvidenceDto): Promise<string | null> {
    if (dto.linkedEntityType === 'ComplianceAssignment') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const assignment = await this.prisma.complianceAssignment.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!assignment) throw new NotFoundException('The linked record was not found.');
      return assignment.careHomeId;
    }
    if (dto.linkedEntityType === 'Audit') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const audit = await this.prisma.audit.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!audit) throw new NotFoundException('The linked record was not found.');
      return audit.careHomeId;
    }
    if (dto.linkedEntityType === 'CorrectiveAction') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const action = await this.prisma.correctiveAction.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!action) throw new NotFoundException('The linked record was not found.');
      return action.careHomeId;
    }
    if (dto.linkedEntityType === 'Resident') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      // A resident the user cannot edit is reported as missing, so their existence is not revealed.
      if (!resident || !hasPermission(user.access, 'resident:edit', resident.careHomeId)) throw new NotFoundException('The linked record was not found.');
      await this.recordResidentAccess(user, resident.id, 'EVIDENCE_ADDED');
      return resident.careHomeId;
    }
    if (dto.linkedEntityType === 'ShiftClocking') {
      // Photo evidence of clocking in or out: only the person on the shift may add it.
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the shift this photo is for.');
      const shift = await this.prisma.rotaShift.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!shift || shift.userId !== user.id) throw new NotFoundException('The linked record was not found.');
      return shift.careHomeId;
    }
    if (dto.linkedEntityType === 'StaffForm') {
      // Files for a form a member of staff has just filled in: only the person who submitted it may add them.
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the form this file is for.');
      const response = await this.prisma.staffFormResponse.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!response || response.submittedById !== user.id) throw new NotFoundException('The linked record was not found.');
      return response.careHomeId;
    }
    if (dto.linkedEntityType === 'CareRecord') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the resident this evidence is for.');
      const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!resident || !hasPermission(user.access, 'clinical:create', resident.careHomeId)) throw new NotFoundException('The linked record was not found.');
      await this.recordResidentAccess(user, resident.id, 'EVIDENCE_ADDED');
      return resident.careHomeId;
    }
    if (dto.linkedEntityType === 'CarePlan') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const carePlan = await this.prisma.carePlan.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!carePlan || !hasPermission(user.access, 'clinical:edit', carePlan.careHomeId)) throw new NotFoundException('The linked record was not found.');
      return carePlan.careHomeId;
    }
    if (dto.linkedEntityType === 'ResidentAssessment') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const assessment = await this.prisma.residentAssessment.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!assessment || !hasPermission(user.access, 'clinical:edit', assessment.careHomeId)) throw new NotFoundException('The linked record was not found.');
      return assessment.careHomeId;
    }
    if (dto.linkedEntityType === 'Incident') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const incident = await this.prisma.incident.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!incident) throw new NotFoundException('The linked record was not found.');
      return incident.careHomeId;
    }
    if (dto.linkedEntityType === 'TrainingRecord') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const training = await this.prisma.trainingRecord.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }), select: { userId: true } });
      if (!training) throw new NotFoundException('The linked record was not found.');
      const placements = await this.prisma.userRoleAssignment.findMany({ where: { userId: training.userId, deletedAt: null, scopeType: 'CARE_HOME' }, select: { careHomeId: true } });
      const homeIds = placements.map((placement) => placement.careHomeId).filter((id): id is string => !!id);
      const allowed = user.access.organisation.includes('workforce:create') || homeIds.some((id) => hasPermission(user.access, 'workforce:create', id));
      if (!allowed) throw new NotFoundException('The linked record was not found.');
      return homeIds[0] ?? null;
    }
    if (dto.linkedEntityType === 'Risk') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const risk = await this.prisma.risk.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!risk) throw new NotFoundException('The linked record was not found.');
      return risk.careHomeId;
    }
    if (dto.linkedEntityType === 'Asset') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const asset = await this.prisma.asset.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!asset) throw new NotFoundException('The linked record was not found.');
      // An organisation-wide asset has no home, so uploading to it needs the permission held organisation-wide.
      return asset.careHomeId;
    }
    if (dto.linkedEntityType === 'WorkOrder') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const workOrder = await this.prisma.workOrder.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!workOrder) throw new NotFoundException('The linked record was not found.');
      return workOrder.careHomeId;
    }
    if (dto.linkedEntityType === 'ContinuityPlan') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const plan = await this.prisma.continuityPlan.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!plan) throw new NotFoundException('The linked record was not found.');
      // A plan for the whole organisation has no home, so its files need organisation-wide evidence access.
      return plan.careHomeId;
    }
    if (dto.linkedEntityType === 'Vehicle') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const vehicle = await this.prisma.vehicle.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!vehicle) throw new NotFoundException('The linked record was not found.');
      return vehicle.careHomeId;
    }
    if (dto.linkedEntityType === 'PurchaseOrder') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const order = await this.prisma.purchaseOrder.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!order || !hasPermission(user.access, 'procurement:edit', order.careHomeId)) throw new NotFoundException('The linked record was not found.');
      return order.careHomeId;
    }
    if (dto.linkedEntityType === 'BusinessContract') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const contract = await this.prisma.businessContract.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      // A contract with no home belongs to the organisation, so only organisation-wide finance users may attach to it.
      const allowed = contract ? (contract.careHomeId ? hasPermission(user.access, 'business:edit', contract.careHomeId) : user.access.organisation.includes('business:edit')) : false;
      if (!contract || !allowed) throw new NotFoundException('The linked record was not found.');
      return contract.careHomeId;
    }
    if (dto.linkedEntityType === 'InspectionOutcome') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const outcome = await this.prisma.inspectionOutcome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!outcome) throw new NotFoundException('The linked record was not found.');
      return outcome.careHomeId;
    }
    if (dto.linkedEntityType === 'CqcAssessment') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const inspection = await this.prisma.cqcAssessment.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!inspection) throw new NotFoundException('The linked record was not found.');
      return inspection.careHomeId;
    }
    if (dto.linkedEntityType === 'Compliment') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const compliment = await this.prisma.compliment.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!compliment) throw new NotFoundException('The linked record was not found.');
      return compliment.careHomeId;
    }
    if (dto.linkedEntityType === 'Complaint') {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const complaint = await this.prisma.complaint.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      if (!complaint) throw new NotFoundException('The linked record was not found.');
      return complaint.careHomeId;
    }
    if (dto.linkedEntityType === RESTRICTED_EVIDENCE_TYPE) {
      if (!dto.linkedEntityId) throw new BadRequestException('Choose the record this evidence supports.');
      const safeguardingCase = await this.prisma.safeguardingCase.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.linkedEntityId }) });
      // A case the user cannot read is reported as missing, so its existence is not revealed.
      if (!safeguardingCase || !hasPermission(user.access, 'safeguarding:edit', safeguardingCase.careHomeId)) throw new NotFoundException('The linked record was not found.');
      await this.recordSafeguardingAccess(user, safeguardingCase.id, 'EVIDENCE_ADDED');
      return safeguardingCase.careHomeId;
    }
    if (dto.linkedEntityType) throw new BadRequestException('Evidence cannot be attached to that kind of record.');
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }) }))) {
      throw new BadRequestException('That care home does not exist.');
    }
    return dto.careHomeId ?? null;
  }

  private assertFileAllowed(file: UploadedFileInput) {
    const extension = file.originalname.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EVIDENCE_TYPES[file.mimetype]?.includes(extension)) {
      throw new BadRequestException('That file type is not allowed. Use PDF, Word, Excel, CSV, text or an image.');
    }
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException(`Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
  }

  async userNames(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }

  toView(row: any, names: Map<string, string>): EvidenceView {
    return {
      id: row.id,
      careHomeId: row.careHomeId,
      title: row.title,
      category: row.category,
      description: row.description,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      linkedEntityType: row.linkedEntityType,
      linkedEntityId: row.linkedEntityId,
      uploadedById: row.uploadedById,
      uploadedByName: names.get(row.uploadedById) ?? null,
      evidenceDate: row.evidenceDate?.toISOString() ?? null,
      validFrom: row.validFrom?.toISOString() ?? null,
      expiryDate: row.expiryDate?.toISOString() ?? null,
      verificationStatus: row.verificationStatus,
      verifiedByName: row.verifiedById ? (names.get(row.verifiedById) ?? null) : null,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      capturedAt: row.capturedAt?.toISOString() ?? null,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}

function sanitiseFileName(name: string): string {
  return name.replace(/[^\w.\- ()]/g, '_').slice(-120);
}
