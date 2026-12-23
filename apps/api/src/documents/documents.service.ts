import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  DOCUMENT_STATUSES,
  hasPermission,
  type ActivityView,
  type DocumentDetail,
  type DocumentDownloadView,
  type DocumentStats,
  type DocumentSummary,
  type Paginated,
  type PermissionKey,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { TasksService } from '../tasks/tasks.service';
import { DocumentCategoriesService } from './document-categories.service';
import { ACKNOWLEDGEMENT_ENTITY, DAY_MILLISECONDS, DOCUMENT_DATE_SOON_DAYS, DOCUMENT_ENTITY, LIVE_DOCUMENT_STATUSES } from './constants/document.constants';
import { ArchiveDocumentDto, ListDocumentsDto, UpdateDocumentDto } from './dto/document.dto';
import { canReadDocument, canSeeDownloadHistory, documentVisibilityWhere } from './helpers/document-access.helper';
import { completionPercent } from './helpers/acknowledgement-audience.helper';
import { DOCUMENT_INCLUDE, permissionsFor, toDocumentDetail, toDocumentSummary, versionPeople, type DocumentRow } from './helpers/document.mapper';

/** Reading the library and editing a document's details. Versions and their lifecycle live in DocumentVersionsService. */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
    private readonly categories: DocumentCategoriesService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListDocumentsDto): Promise<Paginated<DocumentSummary>> {
    const today = startOfUtcDay();
    const soon = new Date(today.getTime() + DOCUMENT_DATE_SOON_DAYS * DAY_MILLISECONDS);
    const search = query.search?.trim();
    const filters: object[] = [
      documentVisibilityWhere(user.access, user.id),
      enumFilter(query.status, DOCUMENT_STATUSES, 'status'),
      query.careHomeId ? { careHomeId: query.careHomeId } : {},
      query.categoryId ? { categoryId: query.categoryId } : {},
      query.ownerId ? { ownerId: query.ownerId } : {},
      query.kind ? { kind: query.kind } : {},
      query.confidentiality ? { confidentiality: query.confidentiality } : {},
      query.mine === 'true' ? { ownerId: user.id } : {},
      query.reviewDue === 'true' ? { status: 'REVIEW_DUE' } : {},
      query.pendingApproval === 'true' ? { versions: { some: { status: 'SUBMITTED' } } } : {},
      query.expiring === 'true' ? { versions: { some: { status: { in: [...LIVE_DOCUMENT_STATUSES] }, expiryDate: { lte: soon } } } } : {},
      search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { reference: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { versions: { some: { extractedText: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : {},
    ];
    const where = scopeToOrganisation(user.organisationId, { AND: filters });
    const [rows, total] = await Promise.all([
      this.prisma.document.findMany({ where, include: DOCUMENT_INCLUDE, orderBy: [{ updatedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.document.count({ where }),
    ]);
    const percents = await this.acknowledgementPercents(rows as unknown as DocumentRow[]);
    return Pagination.of((rows as unknown as DocumentRow[]).map((row) => toDocumentSummary(row, today, percents.get(row.id) ?? null)), total, query) as unknown as Paginated<DocumentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<DocumentDetail> {
    const row = await this.requireReadable(user, id);
    const names = await this.userNames(versionPeople(row));
    const percents = await this.acknowledgementPercents([row]);
    return toDocumentDetail(row, startOfUtcDay(), percents.get(row.id) ?? null, names, permissionsFor(user, row, (key) => this.holds(user, key, row.careHomeId)));
  }

  /** Counts for the dashboard, limited to the homes given (and organisation-wide documents). */
  async stats(user: RequestUser, homeIds: string[]): Promise<DocumentStats> {
    const today = startOfUtcDay();
    const soon = new Date(today.getTime() + DOCUMENT_DATE_SOON_DAYS * DAY_MILLISECONDS);
    const base = { ...scopeToOrganisation(user.organisationId), AND: [documentVisibilityWhere(user.access, user.id), { OR: [{ careHomeId: { in: homeIds } }, { careHomeId: null }] }] };
    const live = { in: [...LIVE_DOCUMENT_STATUSES] as never[] };
    const [published, reviewsDue, expiringSoon, pendingApprovals, acknowledged, outstanding] = await Promise.all([
      this.prisma.document.count({ where: { ...base, status: 'PUBLISHED' } }),
      this.prisma.document.count({ where: { ...base, status: 'REVIEW_DUE' } }),
      this.prisma.document.count({ where: { ...base, versions: { some: { status: live, expiryDate: { lte: soon } } } } }),
      this.prisma.documentVersion.count({ where: { organisationId: user.organisationId, status: 'SUBMITTED', document: { is: base } } }),
      this.prisma.documentAcknowledgement.count({ where: { organisationId: user.organisationId, status: 'ACKNOWLEDGED', version: { document: { is: base } } } }),
      this.prisma.documentAcknowledgement.count({ where: { organisationId: user.organisationId, status: 'PENDING', version: { document: { is: base } } } }),
    ]);
    return { published, reviewsDue, expiringSoon, pendingApprovals, acknowledgementCompletionPercent: completionPercent(acknowledged, acknowledged + outstanding) ?? 100, outstandingAcknowledgements: outstanding };
  }

  async downloads(user: RequestUser, id: string): Promise<DocumentDownloadView[]> {
    const row = await this.requireReadable(user, id);
    if (!canSeeDownloadHistory(user.access, user.id, row)) throw new ForbiddenException('Only the owner and people who export documents can see who downloaded it.');
    const rows = await this.prisma.documentDownload.findMany({ where: { organisationId: user.organisationId, documentId: id }, orderBy: { createdAt: 'desc' }, take: 200, include: { version: { select: { versionLabel: true } } } });
    return rows.map((entry) => ({ id: entry.id, versionId: entry.versionId, versionLabel: entry.version.versionLabel, userName: entry.userName, createdAt: entry.createdAt.toISOString() }));
  }

  async comments(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.requireReadable(user, id);
    return this.activity.list(user.organisationId, DOCUMENT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    await this.requireReadable(user, id);
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, id, body);
    return this.activity.list(user.organisationId, DOCUMENT_ENTITY, id);
  }

  // ── changing ──────────────────────────────────────────────────────────────
  async update(user: RequestUser, id: string, dto: UpdateDocumentDto): Promise<DocumentDetail> {
    const row = await this.requireReadable(user, id);
    this.assertCanEdit(user, row);
    if (row.status === 'ARCHIVED') throw new BadRequestException('An archived document cannot be changed.');
    if (dto.categoryId && dto.categoryId !== row.categoryId) await this.categories.requireActive(user.organisationId, dto.categoryId);
    if (dto.ownerId) await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
    await this.prisma.document.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description: dto.description?.trim(),
        kind: dto.kind as never,
        categoryId: dto.categoryId,
        ownerId: dto.ownerId,
        confidentiality: dto.confidentiality as never,
        reviewFrequencyMonths: dto.reviewFrequencyMonths,
        requiresAcknowledgement: dto.requiresAcknowledgement,
        mustReadToEnd: dto.mustReadToEnd,
        acknowledgementDueDays: dto.acknowledgementDueDays,
        audience: dto.audience as never,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.updateVersionDates(id, row.currentVersionId, dto);
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, id, 'Details updated', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'document.updated', entityType: DOCUMENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Moves the effective, review or expiry date of the version people read now (or the latest one before anything is published). */
  private async updateVersionDates(documentId: string, currentVersionId: string | null, dto: UpdateDocumentDto): Promise<void> {
    const dates = { effectiveDate: dto.effectiveDate, reviewDate: dto.reviewDate, expiryDate: dto.expiryDate };
    if (Object.values(dates).every((value) => value === undefined)) return;
    const version = currentVersionId
      ? { id: currentVersionId }
      : await this.prisma.documentVersion.findFirst({ where: { documentId }, orderBy: { versionNumber: 'desc' }, select: { id: true } });
    if (!version) return;
    const asDate = (value: string | undefined) => (value === undefined ? undefined : value === '' ? null : new Date(value));
    const updated = await this.prisma.documentVersion.update({ where: { id: version.id }, data: { effectiveDate: asDate(dates.effectiveDate), reviewDate: asDate(dates.reviewDate), expiryDate: asDate(dates.expiryDate) } });
    // Moving the review date into the future ends a "review due" flag the daily check had raised.
    if (updated.status === 'REVIEW_DUE' && (!updated.reviewDate || updated.reviewDate.getTime() > Date.now())) {
      await this.prisma.$transaction([
        this.prisma.documentVersion.update({ where: { id: version.id }, data: { status: 'PUBLISHED' } }),
        this.prisma.document.updateMany({ where: { id: documentId, status: 'REVIEW_DUE' }, data: { status: 'PUBLISHED' } }),
      ]);
    }
  }

  async archive(user: RequestUser, id: string, dto: ArchiveDocumentDto): Promise<DocumentDetail> {
    const row = await this.requireReadable(user, id);
    if (!this.holds(user, 'document:archive', row.careHomeId)) throw new ForbiddenException('You do not have permission to archive documents here.');
    if (row.status === 'ARCHIVED') return this.get(user, id);
    await this.prisma.$transaction([
      this.prisma.document.update({ where: { id }, data: { status: 'ARCHIVED', updatedBy: CreatorHelper.resolve(user) } }),
      this.prisma.documentVersion.updateMany({ where: { documentId: id, status: { in: ['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE'] as never[] } }, data: { status: 'ARCHIVED' } }),
      this.prisma.documentAcknowledgement.updateMany({ where: { documentId: id, status: 'PENDING' }, data: { status: 'SUPERSEDED' } }),
    ]);
    const pending = await this.prisma.documentAcknowledgement.findMany({ where: { documentId: id, status: 'SUPERSEDED' }, select: { id: true } });
    for (const acknowledgement of pending) await this.tasks.completeForSource(ACKNOWLEDGEMENT_ENTITY, acknowledgement.id, 'DOCUMENT');
    await this.activity.add(user, user.organisationId, DOCUMENT_ENTITY, id, `Archived: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'document.archived', entityType: DOCUMENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── shared with the other document services ──────────────────────────────
  /** A document the person may open, or a 404 so restricted documents are not revealed. */
  async requireReadable(user: RequestUser, id: string): Promise<DocumentRow> {
    const row = (await this.prisma.document.findFirst({ where: scopeToOrganisation(user.organisationId, { id }), include: DOCUMENT_INCLUDE })) as unknown as DocumentRow | null;
    if (!row || !canReadDocument(user.access, user.id, row as never)) throw new NotFoundException('Document not found.');
    return row;
  }

  /** The owner may always work on their own document; everyone else needs document:edit for its home. */
  assertCanEdit(user: RequestUser, row: { careHomeId: string | null; ownerId: string }): void {
    if (row.ownerId === user.id || this.holds(user, 'document:edit', row.careHomeId)) return;
    throw new ForbiddenException('You do not have permission to edit this document.');
  }

  holds(user: RequestUser, key: PermissionKey | string, careHomeId: string | null): boolean {
    return hasPermission(user.access, key as PermissionKey, careHomeId);
  }

  async userNames(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }

  /** Acknowledged share of the people asked about each document's published version. */
  private async acknowledgementPercents(rows: DocumentRow[]): Promise<Map<string, number | null>> {
    const versionIds = rows.map((row) => row.currentVersionId).filter((id): id is string => !!id);
    const result = new Map<string, number | null>();
    if (!versionIds.length) return result;
    const groups = await this.prisma.documentAcknowledgement.groupBy({ by: ['versionId', 'status'], where: { versionId: { in: versionIds }, status: { in: ['PENDING', 'ACKNOWLEDGED'] } }, _count: { _all: true } });
    for (const row of rows) {
      if (!row.currentVersionId) continue;
      const own = groups.filter((group) => group.versionId === row.currentVersionId);
      const acknowledged = own.find((group) => group.status === 'ACKNOWLEDGED')?._count._all ?? 0;
      const pending = own.find((group) => group.status === 'PENDING')?._count._all ?? 0;
      result.set(row.id, completionPercent(acknowledged, acknowledged + pending));
    }
    return result;
  }
}
