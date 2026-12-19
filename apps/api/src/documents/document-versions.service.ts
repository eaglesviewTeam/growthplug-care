import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { DocumentDetail, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { DocumentAcknowledgementsService } from './document-acknowledgements.service';
import { DocumentCategoriesService } from './document-categories.service';
import { DocumentFilesService } from './document-files.service';
import { DocumentsService } from './documents.service';
import { DOCUMENT_ENTITY, DOCUMENT_REFERENCE_PREFIX } from './constants/document.constants';
import { AddVersionDto, CreateDocumentDto, DecideVersionDto, RejectVersionDto } from './dto/document.dto';
import { assertVersionEditable, assertVersionTransition, canStartNewVersion, nextReviewDate, nextVersionLabel, type VersionAction } from './helpers/document-lifecycle.helper';
import { extractText } from './helpers/text-extraction.helper';
import type { DocumentRow } from './helpers/document.mapper';

/** Uploading versions and moving them through submit, approve, publish. */
@Injectable()
export class DocumentVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly tasks: TasksService,
    private readonly documents: DocumentsService,
    private readonly categories: DocumentCategoriesService,
    private readonly files: DocumentFilesService,
    private readonly acknowledgements: DocumentAcknowledgementsService,
  ) {}

  // ── uploading ─────────────────────────────────────────────────────────────
  async create(user: RequestUser, file: UploadedFileInput | undefined, dto: CreateDocumentDto): Promise<DocumentDetail> {
    this.files.assertAllowed(file);
    const careHomeId = dto.careHomeId ?? null;
    this.access.assertHome(user, 'document:create', careHomeId);
    if (careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: careHomeId }), select: { id: true } }))) throw new BadRequestException('That care home does not exist.');
    await this.categories.requireActive(user.organisationId, dto.categoryId);
    const ownerId = dto.ownerId ?? user.id;
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [ownerId]);

    const document = await this.prisma.document.create({
      data: {
        organisationId: user.organisationId,
        careHomeId,
        reference: await this.references.next(user.organisationId, DOCUMENT_REFERENCE_PREFIX),
        kind: (dto.kind ?? 'POLICY') as never,
        categoryId: dto.categoryId,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        ownerId,
        confidentiality: (dto.confidentiality ?? 'GENERAL') as never,
        reviewFrequencyMonths: dto.reviewFrequencyMonths,
        requiresAcknowledgement: dto.requiresAcknowledgement ?? false,
        mustReadToEnd: dto.mustReadToEnd ?? false,
        acknowledgementDueDays: dto.acknowledgementDueDays ?? 14,
        audience: (dto.audience ?? {}) as never,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.writeVersion(user, document.id, document.title, careHomeId, file, { versionNumber: 1, label: dto.versionLabel?.trim() || '1.0', ...dto });
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, document.id, 'Document created', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'document.created', entityType: DOCUMENT_ENTITY, entityId: document.id, careHomeId });
    return this.documents.get(user, document.id);
  }

  async addVersion(user: RequestUser, id: string, file: UploadedFileInput | undefined, dto: AddVersionDto): Promise<DocumentDetail> {
    this.files.assertAllowed(file);
    const row = await this.documents.requireReadable(user, id);
    this.documents.assertCanEdit(user, row);
    if (row.status === 'ARCHIVED') throw new BadRequestException('An archived document cannot have new versions.');
    if (!canStartNewVersion(row.versions.map((version) => version.status as never))) throw new ConflictException('A version is already being prepared. Finish or send back that one first.');
    const latest = row.versions[0];
    await this.writeVersion(user, id, row.title, row.careHomeId, file, {
      versionNumber: (latest?.versionNumber ?? 0) + 1,
      label: dto.versionLabel?.trim() || nextVersionLabel(latest?.versionLabel ?? null, dto.majorChange ?? false),
      ...dto,
    });
    await this.recomputeStatus(id);
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, id, 'New version added as a draft', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'document.version_added', entityType: DOCUMENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.documents.get(user, id);
  }

  // ── lifecycle ─────────────────────────────────────────────────────────────
  async submit(user: RequestUser, id: string, versionId: string): Promise<DocumentDetail> {
    const { row, version } = await this.load(user, id, versionId);
    this.documents.assertCanEdit(user, row);
    if (!(this.documents.holds(user, 'document:submit', row.careHomeId) || row.ownerId === user.id)) throw new ForbiddenException('You do not have permission to submit documents here.');
    assertVersionEditable(version);
    if (!version.evidenceId) throw new BadRequestException('Upload the file before submitting for approval.');
    const to = assertVersionTransition('submit', version, user.id);
    await this.prisma.documentVersion.update({ where: { id: versionId }, data: { status: to, submittedById: user.id, submittedAt: new Date(), decisionComments: null } });
    await this.recomputeStatus(id);
    const approvers = (await this.usersWithPermission(user.organisationId, 'document:approve', row.careHomeId)).filter((entry) => entry !== user.id);
    await this.notifications.notify(user.organisationId, approvers, { type: 'document.approval_requested', title: 'A document needs your approval', body: row.reference, link: this.link(id) });
    for (const approverId of approvers) {
      await this.tasks.createRecord(user.organisationId, { type: 'DOCUMENT', title: `Approve document: ${row.title}`.slice(0, 200), description: row.reference, careHomeId: row.careHomeId, assigneeId: approverId, sourceType: DOCUMENT_ENTITY, sourceId: id }, user);
    }
    await this.finish(user, row, `Version ${version.versionLabel} submitted for approval`, 'document.submitted');
    return this.documents.get(user, id);
  }

  async approve(user: RequestUser, id: string, versionId: string, dto: DecideVersionDto): Promise<DocumentDetail> {
    const { row, version } = await this.load(user, id, versionId);
    this.assertHolds(user, 'document:approve', row.careHomeId);
    const to = assertVersionTransition('approve', version, user.id, user.access.organisation.includes('user:create'));
    await this.prisma.documentVersion.update({ where: { id: versionId }, data: { status: to, approvedById: user.id, approvedAt: new Date(), decisionComments: dto.comments?.trim() || null } });
    await this.recomputeStatus(id);
    await this.tasks.completeForSource(DOCUMENT_ENTITY, id, 'DOCUMENT');
    const publishers = (await this.usersWithPermission(user.organisationId, 'document:publish', row.careHomeId)).filter((entry) => entry !== user.id);
    await this.notifications.notify(user.organisationId, [...publishers, ...(version.submittedById ? [version.submittedById] : [])], { type: 'document.approved', title: 'A document was approved', body: row.reference, link: this.link(id) });
    await this.finish(user, row, `Version ${version.versionLabel} approved${dto.comments ? `: ${dto.comments.trim()}` : ''}`, 'document.approved');
    return this.documents.get(user, id);
  }

  async reject(user: RequestUser, id: string, versionId: string, dto: RejectVersionDto): Promise<DocumentDetail> {
    const { row, version } = await this.load(user, id, versionId);
    this.assertHolds(user, 'document:reject', row.careHomeId);
    const to = assertVersionTransition('reject', version, user.id, user.access.organisation.includes('user:create'));
    await this.prisma.documentVersion.update({ where: { id: versionId }, data: { status: to, decisionComments: dto.comments.trim(), submittedById: null, submittedAt: null } });
    await this.recomputeStatus(id);
    await this.tasks.completeForSource(DOCUMENT_ENTITY, id, 'DOCUMENT');
    await this.notifications.notify(user.organisationId, [row.ownerId, ...(version.submittedById ? [version.submittedById] : [])], { type: 'document.rejected', title: 'A document was sent back', body: row.reference, link: this.link(id) });
    await this.finish(user, row, `Version ${version.versionLabel} sent back: ${dto.comments.trim()}`, 'document.rejected');
    return this.documents.get(user, id);
  }

  /** Publishing makes this version the one staff read, retires the previous one and asks the audience to acknowledge. */
  async publish(user: RequestUser, id: string, versionId: string): Promise<DocumentDetail> {
    const { row, version } = await this.load(user, id, versionId);
    this.assertHolds(user, 'document:publish', row.careHomeId);
    const to = assertVersionTransition('publish', version, user.id);
    const now = new Date();
    const reviewDate = version.reviewDate ?? nextReviewDate(now, row.reviewFrequencyMonths);
    await this.prisma.$transaction([
      this.prisma.documentVersion.updateMany({ where: { documentId: id, id: { not: versionId }, status: { in: ['PUBLISHED', 'REVIEW_DUE'] as never[] } }, data: { status: 'SUPERSEDED', supersededAt: now } }),
      this.prisma.documentVersion.update({ where: { id: versionId }, data: { status: to, publishedById: user.id, publishedAt: now, reviewDate, effectiveDate: version.effectiveDate ?? now } }),
      this.prisma.document.update({ where: { id }, data: { currentVersionId: versionId, status: 'PUBLISHED', updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.acknowledgements.supersedeOthers(id, versionId);
    if (row.requiresAcknowledgement) await this.acknowledgements.issue(user, { ...row, organisationId: user.organisationId }, versionId);
    await this.finish(user, row, `Version ${version.versionLabel} published`, 'document.published');
    return this.documents.get(user, id);
  }

  /** The file of one version, after the document's own access rules. Every download is recorded. */
  /** The words of a version, for reading on screen. Reading does not count as acknowledging, so nothing is recorded. */
  async readText(user: RequestUser, id: string, versionId: string): Promise<{ text: string | null; hasFile: boolean }> {
    const { version } = await this.load(user, id, versionId);
    const stored = await this.prisma.documentVersion.findUnique({ where: { id: version.id }, select: { extractedText: true } });
    return { text: stored?.extractedText ?? null, hasFile: !!version.evidenceId };
  }

  async download(user: RequestUser, id: string, versionId: string) {
    const { row, version } = await this.load(user, id, versionId);
    const file = await this.files.open(user.organisationId, version.evidenceId);
    await this.prisma.documentDownload.create({ data: { organisationId: user.organisationId, documentId: row.id, versionId, userId: user.id, userName: user.name } });
    await this.auditLog.record(user, { action: 'document.downloaded', entityType: DOCUMENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { version: version.versionLabel } });
    return file;
  }

  /** Keeps the document's own status in step: the live version's, or the newest version's when none is live. */
  async recomputeStatus(documentId: string): Promise<void> {
    const document = await this.prisma.document.findFirst({ where: { id: documentId }, include: { versions: { orderBy: { versionNumber: 'desc' } } } });
    if (!document || document.status === 'ARCHIVED') return;
    const live = document.versions.find((version) => version.id === document.currentVersionId);
    const status = live ? live.status : (document.versions[0]?.status ?? 'DRAFT');
    if (status !== document.status) await this.prisma.document.update({ where: { id: documentId }, data: { status } });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async writeVersion(
    user: RequestUser,
    documentId: string,
    title: string,
    careHomeId: string | null,
    file: UploadedFileInput,
    input: { versionNumber: number; label: string; changeSummary?: string; effectiveDate?: string; reviewDate?: string; expiryDate?: string },
  ): Promise<void> {
    const version = await this.prisma.documentVersion.create({
      data: {
        organisationId: user.organisationId,
        documentId,
        versionNumber: input.versionNumber,
        versionLabel: input.label,
        changeSummary: input.changeSummary?.trim(),
        fileName: file.originalname.slice(-120),
        mimeType: file.mimetype,
        effectiveDate: input.effectiveDate ? new Date(input.effectiveDate) : null,
        reviewDate: input.reviewDate ? new Date(input.reviewDate) : null,
        expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
        createdById: user.id,
      },
    });
    try {
      const evidenceId = await this.files.store(user, file, { title: `${title} (version ${input.label})`, careHomeId, versionId: version.id });
      const extractedText = await extractText(file.buffer, file.mimetype, file.originalname);
      await this.prisma.documentVersion.update({ where: { id: version.id }, data: { evidenceId, extractedText } });
    } catch (error) {
      await this.prisma.documentVersion.delete({ where: { id: version.id } });
      throw error;
    }
  }

  private async load(user: RequestUser, id: string, versionId: string) {
    const row = await this.documents.requireReadable(user, id);
    const version = row.versions.find((entry) => entry.id === versionId);
    if (!version) throw new BadRequestException('That version does not belong to this document.');
    return { row, version };
  }

  private assertHolds(user: RequestUser, key: Parameters<AccessService['assertHome']>[1], careHomeId: string | null) {
    this.access.assertHome(user, key, careHomeId);
  }

  private async finish(user: RequestUser, row: DocumentRow, message: string, action: string) {
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, row.id, message, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action, entityType: DOCUMENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
  }

  private link(id: string) {
    return `/documents/detail/?id=${id}`;
  }

  /** People holding a permission for a home, or organisation-wide for a document that covers everyone. */
  private async usersWithPermission(organisationId: string, key: Parameters<AccessService['assertHome']>[1], careHomeId: string | null): Promise<string[]> {
    if (careHomeId) return this.access.usersWithPermission(organisationId, key, careHomeId);
    const now = new Date();
    const rows = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId, scopeType: 'ORGANISATION', readOnly: false, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], role: { deletedAt: null, permissions: { has: key } }, user: { accountStatus: 'ACTIVE', deletedAt: null } },
      select: { userId: true },
    });
    return [...new Set(rows.map((entry) => entry.userId))];
  }
}

export type { VersionAction };
