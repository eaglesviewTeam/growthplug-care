import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AttachedFileView, AttachmentsView, LinkedUrlView, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditTrailService } from '../audit/audit-trail.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { evidenceVisibilityFilter } from './helpers/restricted-evidence.helper';
import { EvidenceService } from './evidence.service';
import { AddUrlDto, AttachmentTargetDto, LinkFilesDto, UnlinkFileDto } from './dto/evidence-attachments.dto';

/**
 * Files, connected files and web links on a record. A file can be uploaded to the record, connected from the
 * Evidence Management register (so it is stored once and reused), or replaced by a link to a web page.
 */
@Injectable()
export class EvidenceAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly trail: AuditTrailService,
    private readonly evidence: EvidenceService,
  ) {}

  async list(user: RequestUser, target: AttachmentTargetDto): Promise<AttachmentsView> {
    await this.trail.assertCanSee(user, target.entityType, target.entityId);
    const links = await this.prisma.evidenceLink.findMany({ where: { organisationId: user.organisationId, entityType: target.entityType, entityId: target.entityId }, select: { evidenceId: true } });
    const linkedIds = links.map((link) => link.evidenceId);
    const rows = await this.prisma.evidence.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId),
        ...this.evidence.visibleHomes(user),
        ...evidenceVisibilityFilter((key) => this.access.scope(user, key)),
        OR: [{ linkedEntityType: target.entityType, linkedEntityId: target.entityId }, ...(linkedIds.length ? [{ id: { in: linkedIds } }] : [])],
      },
      orderBy: { createdAt: 'desc' },
    });
    const urlRows = await this.prisma.linkedUrl.findMany({ where: { organisationId: user.organisationId, entityType: target.entityType, entityId: target.entityId }, orderBy: { createdAt: 'desc' } });
    const names = await this.evidence.userNames([...rows.map((row) => row.uploadedById), ...rows.map((row) => row.verifiedById)]);
    const files = rows.map((row): AttachedFileView => ({
      ...this.evidence.toView(row, names),
      attachedHow: row.linkedEntityType === target.entityType && row.linkedEntityId === target.entityId ? 'UPLOADED' : 'LINKED',
    }));
    const urls = urlRows.map((row): LinkedUrlView => ({ id: row.id, title: row.title, url: row.url, createdAt: row.createdAt.toISOString(), createdByName: (row.createdBy as { name?: string } | null)?.name ?? null }));
    return { files, urls };
  }

  /** Connects files already in Evidence Management. A file already connected is left alone. */
  async link(user: RequestUser, dto: LinkFilesDto): Promise<void> {
    const careHomeId = await this.assertCanEdit(user, dto);
    const found = await this.prisma.evidence.findMany({
      where: { ...scopeToOrganisation(user.organisationId, { id: { in: dto.evidenceIds } }), ...this.evidence.visibleHomes(user), ...evidenceVisibilityFilter((key) => this.access.scope(user, key)) },
      select: { id: true, title: true },
    });
    if (found.length !== new Set(dto.evidenceIds).size) throw new NotFoundException('One of the files you chose was not found.');
    await this.prisma.evidenceLink.createMany({
      data: found.map((file) => ({ organisationId: user.organisationId, evidenceId: file.id, entityType: dto.entityType, entityId: dto.entityId, createdBy: CreatorHelper.resolve(user) })),
      skipDuplicates: true,
    });
    await this.audit.record(user, { action: `${dto.entityType}.evidence.linked`, entityType: dto.entityType, entityId: dto.entityId, careHomeId, metadata: { note: `Connected from Evidence Management: ${found.map((file) => file.title).join(', ')}` } });
  }

  async unlink(user: RequestUser, dto: UnlinkFileDto): Promise<void> {
    const careHomeId = await this.assertCanEdit(user, dto);
    await this.prisma.evidenceLink.deleteMany({ where: { organisationId: user.organisationId, evidenceId: dto.evidenceId, entityType: dto.entityType, entityId: dto.entityId } });
    await this.audit.record(user, { action: `${dto.entityType}.evidence.unlinked`, entityType: dto.entityType, entityId: dto.entityId, careHomeId, metadata: { note: 'A connected file was removed from this record' } });
  }

  async addUrl(user: RequestUser, dto: AddUrlDto): Promise<LinkedUrlView> {
    const careHomeId = await this.assertCanEdit(user, dto);
    const row = await this.prisma.linkedUrl.create({ data: { organisationId: user.organisationId, entityType: dto.entityType, entityId: dto.entityId, title: dto.title.trim(), url: dto.url.trim(), createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: `${dto.entityType}.url.added`, entityType: dto.entityType, entityId: dto.entityId, careHomeId, metadata: { note: `Web link added: ${row.title}` } });
    return { id: row.id, title: row.title, url: row.url, createdAt: row.createdAt.toISOString(), createdByName: user.name };
  }

  async removeUrl(user: RequestUser, id: string): Promise<void> {
    const row = await this.prisma.linkedUrl.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('Link not found.');
    const careHomeId = await this.assertCanEdit(user, { entityType: row.entityType, entityId: row.entityId });
    await this.prisma.linkedUrl.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.audit.record(user, { action: `${row.entityType}.url.removed`, entityType: row.entityType, entityId: row.entityId, careHomeId, metadata: { note: `Web link removed: ${row.title}` } });
  }

  /** Adding or removing a link needs the same right as adding evidence at the record's home. */
  private async assertCanEdit(user: RequestUser, target: AttachmentTargetDto): Promise<string> {
    const careHomeId = await this.trail.assertCanSee(user, target.entityType, target.entityId);
    this.access.assertHome(user, 'evidence:create' as PermissionKey, careHomeId);
    return careHomeId;
  }
}
