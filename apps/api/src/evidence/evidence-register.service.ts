import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  EVIDENCE_EXPIRING_SOON_DAYS,
  type EvidenceGroup,
  type EvidenceRegisterRow,
  type EvidenceRegisterStats,
  type EvidenceRegisterStatus,
  type EvidenceSupportType,
  type LinkableRecord,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { AddEvidenceLinksDto, EvidenceFromRecordDto, EvidenceLinkInputDto, EvidenceRegisterQueryDto, UpdateEvidenceDetailsDto } from './dto/evidence-register.dto';
import { EvidenceService } from './evidence.service';
import { evidenceGroupFilter, evidenceGroupOf } from './helpers/evidence-group.helper';

const RECORD_SOURCE: Record<string, string> = { Audit: 'Audits', Document: 'Policies', Incident: 'Incidents', Complaint: 'Complaints', TrainingCourse: 'Training' };
const RECORD_CATEGORY: Record<string, string> = { Audit: 'Audit report', Document: 'Policy', Incident: 'Incident investigation', Complaint: 'Complaint outcome', TrainingCourse: 'Training' };

/**
 * The central evidence register. One piece of evidence can support several requirements, quality statements, KLOEs,
 * regulations, audits and improvement actions, and records from other modules can be used without uploading a file.
 */
@Injectable()
export class EvidenceRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly evidence: EvidenceService,
  ) {}

  async register(user: RequestUser, query: EvidenceRegisterQueryDto): Promise<Paginated<EvidenceRegisterRow>> {
    const today = new Date();
    const status = query.evidenceStatus;
    const where = {
      ...this.baseWhere(user, query),
      AND: [
        ...(status === 'EXPIRED' ? [{ expiryDate: { lt: today } }] : status ? [{ verificationStatus: status as never }, { OR: [{ expiryDate: null }, { expiryDate: { gte: today } }] }] : []),
        ...(query.search?.trim() ? [searchFilter(query.search, ['title', 'description', 'fileName'])] : []),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.evidence.findMany({ where, include: { links: true }, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.evidence.count({ where }),
    ]);
    const [labels, people, homes] = await Promise.all([
      this.labelsFor(user.organisationId, rows.flatMap((row) => row.links)),
      this.prisma.user.findMany({ where: { id: { in: rows.flatMap((row) => [row.uploadedById, row.verifiedById ?? '']) } }, select: { id: true, displayName: true } }),
      this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId ?? '') } }, select: { id: true, name: true } }),
    ]);
    const data: EvidenceRegisterRow[] = rows.map((row) => ({
      id: row.id, title: row.title, category: row.category, source: row.source ?? 'Upload', careHomeId: row.careHomeId, careHomeName: homes.find((home) => home.id === row.careHomeId)?.name ?? null,
      description: row.description, fileName: row.fileName, recordType: row.recordType, recordId: row.recordId, domains: row.domains,
      links: row.links.map((link) => ({ id: link.id, entityType: link.entityType as EvidenceSupportType, entityId: link.entityId, label: labels.get(`${link.entityType}:${link.entityId}`) ?? 'Removed record' })),
      status: (row.expiryDate && row.expiryDate < today ? 'EXPIRED' : row.verificationStatus) as EvidenceRegisterStatus,
      evidenceDate: row.evidenceDate?.toISOString() ?? null, expiryDate: row.expiryDate?.toISOString() ?? null,
      verifiedByName: row.verifiedById ? people.find((person) => person.id === row.verifiedById)?.displayName ?? null : null,
      uploadedByName: people.find((person) => person.id === row.uploadedById)?.displayName ?? 'Unknown', createdAt: row.createdAt.toISOString(),
      mimeType: row.mimeType, group: evidenceGroupOf(row),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<EvidenceRegisterRow>;
  }

  /** Counts for the Evidence Management dashboard, using the same home, group and domain filters as the list. */
  async stats(user: RequestUser, query: EvidenceRegisterQueryDto): Promise<EvidenceRegisterStats> {
    const today = new Date();
    const soon = new Date(today.getTime() + EVIDENCE_EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000);
    const where = this.baseWhere(user, query);
    const inDate = { OR: [{ expiryDate: null }, { expiryDate: { gte: today } }] };
    const count = (extra: object) => this.prisma.evidence.count({ where: { ...where, AND: [extra] } });
    const [total, verified, pending, rejected, expired, expiringSoon] = await Promise.all([
      this.prisma.evidence.count({ where }),
      count({ AND: [{ verificationStatus: 'VERIFIED' }, inDate] }),
      count({ AND: [{ verificationStatus: 'PENDING' }, inDate] }),
      count({ AND: [{ verificationStatus: 'REJECTED' }, inDate] }),
      count({ expiryDate: { lt: today } }),
      count({ expiryDate: { gte: today, lte: soon } }),
    ]);
    return { total, verified, pending, rejected, expired, expiringSoon };
  }

  /** Adds links from one piece of evidence to the things it supports. A link that already exists is left alone. */
  async addLinks(user: RequestUser, evidenceId: string, dto: AddEvidenceLinksDto): Promise<void> {
    const row = await this.requireEvidence(user, evidenceId);
    this.access.assertHome(user, 'evidence:create', row.careHomeId);
    await this.assertTargets(user.organisationId, dto.links);
    await this.prisma.evidenceLink.createMany({
      data: dto.links.map((link) => ({ organisationId: user.organisationId, evidenceId, entityType: link.entityType, entityId: link.entityId, createdBy: CreatorHelper.resolve(user) })),
      skipDuplicates: true,
    });
    await this.audit.record(user, { action: 'evidence.linked', entityType: 'Evidence', entityId: evidenceId, careHomeId: row.careHomeId ?? undefined, metadata: { links: dto.links.length } });
  }

  async removeLink(user: RequestUser, evidenceId: string, linkId: string): Promise<void> {
    const row = await this.requireEvidence(user, evidenceId);
    this.access.assertHome(user, 'evidence:create', row.careHomeId);
    await this.prisma.evidenceLink.deleteMany({ where: { id: linkId, evidenceId, organisationId: user.organisationId } });
    await this.audit.record(user, { action: 'evidence.unlinked', entityType: 'Evidence', entityId: evidenceId, careHomeId: row.careHomeId ?? undefined });
  }

  async updateDetails(user: RequestUser, evidenceId: string, dto: UpdateEvidenceDetailsDto): Promise<void> {
    const row = await this.requireEvidence(user, evidenceId);
    this.access.assertHome(user, 'evidence:create', row.careHomeId);
    await this.prisma.evidence.update({
      where: { id: evidenceId },
      data: { title: dto.title, category: dto.category, source: dto.source, description: dto.description, domains: dto.domains as never, expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined, evidenceDate: dto.evidenceDate ? new Date(dto.evidenceDate) : undefined, updatedBy: CreatorHelper.resolve(user) },
    });
  }

  /** Records from other modules that could be used as evidence, with whether they already are. */
  async linkableRecords(user: RequestUser): Promise<LinkableRecord[]> {
    const org = user.organisationId;
    const base = { ...scopeToOrganisation(org) };
    const canSeeTraining = user.access.organisation.includes('workforce:view');
    const [audits, documents, incidents, complaints, courses, existing] = await Promise.all([
      this.prisma.audit.findMany({ where: { ...base, ...this.access.homeFilter(user, 'audit:view', 'careHomeId'), status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, reference: true, title: true, careHomeId: true } }),
      this.prisma.document.findMany({ where: { ...base, status: 'PUBLISHED' }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, reference: true, title: true, careHomeId: true } }),
      this.prisma.incident.findMany({ where: { ...base, ...this.access.homeFilter(user, 'incident:view', 'careHomeId'), status: 'CLOSED' }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, reference: true, title: true, careHomeId: true } }),
      this.prisma.complaint.findMany({ where: { ...base, ...this.access.homeFilter(user, 'complaint:view', 'careHomeId'), status: { in: ['RESOLVED', 'CLOSED'] } }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, reference: true, category: true, careHomeId: true } }),
      canSeeTraining ? this.prisma.trainingCourse.findMany({ where: { ...base, isActive: true }, orderBy: { name: 'asc' }, take: 100, select: { id: true, code: true, name: true } }) : Promise.resolve([]),
      this.prisma.evidence.findMany({ where: { ...base, recordType: { not: null }, deletedAt: null }, select: { recordType: true, recordId: true } }),
    ]);
    const used = new Set(existing.map((entry) => `${entry.recordType}:${entry.recordId}`));
    const entries = (type: LinkableRecord['recordType'], list: Array<{ id: string; reference: string; title: string; careHomeId: string | null }>): LinkableRecord[] =>
      list.map((record) => ({ recordType: type, recordId: record.id, title: record.title, reference: record.reference, source: RECORD_SOURCE[type], careHomeId: record.careHomeId, alreadyEvidence: used.has(`${type}:${record.id}`) }));
    return [
      ...entries('Audit', audits), ...entries('Document', documents), ...entries('Incident', incidents),
      ...entries('Complaint', complaints.map((row) => ({ id: row.id, reference: row.reference, title: `${row.category} complaint`, careHomeId: row.careHomeId }))),
      ...entries('TrainingCourse', courses.map((row) => ({ id: row.id, reference: row.code, title: row.name, careHomeId: null }))),
    ];
  }

  /** Brings a record from another module into the register, so it can be linked like any other evidence. */
  async fromRecord(user: RequestUser, dto: EvidenceFromRecordDto): Promise<{ id: string }> {
    const record = await this.recordFor(user, dto.recordType, dto.recordId);
    if (!record) throw new NotFoundException('That record was not found.');
    this.access.assertHome(user, 'evidence:create', record.careHomeId);
    if (await this.prisma.evidence.findFirst({ where: { organisationId: user.organisationId, recordType: dto.recordType, recordId: dto.recordId, deletedAt: null } })) throw new BadRequestException('That record is already in the evidence register.');
    const row = await this.prisma.evidence.create({
      data: {
        organisationId: user.organisationId, careHomeId: record.careHomeId, title: record.title, category: RECORD_CATEGORY[dto.recordType], description: `${RECORD_SOURCE[dto.recordType]} record ${record.reference}`,
        fileName: `${record.reference}`, mimeType: 'application/x-record', sizeBytes: 0, storageKey: `record:${dto.recordType}:${dto.recordId}`, source: RECORD_SOURCE[dto.recordType], recordType: dto.recordType, recordId: dto.recordId,
        domains: (dto.domains ?? []) as never, uploadedById: user.id, createdBy: CreatorHelper.resolve(user),
        links: dto.links?.length ? { create: dto.links.map((link) => ({ organisationId: user.organisationId, entityType: link.entityType, entityId: link.entityId })) } : undefined,
      },
    });
    await this.audit.record(user, { action: 'evidence.from-record', entityType: 'Evidence', entityId: row.id, careHomeId: record.careHomeId ?? undefined });
    return { id: row.id };
  }

  /** Looks up a record in the module it came from, limited to what this person may see. */
  private async recordFor(user: RequestUser, type: string, id: string): Promise<{ reference: string; title: string; careHomeId: string | null } | null> {
    const where = (key: Parameters<AccessService['homeFilter']>[1]) => ({ ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, key, 'careHomeId') });
    switch (type) {
      case 'Audit': return this.prisma.audit.findFirst({ where: where('audit:view'), select: { reference: true, title: true, careHomeId: true } });
      case 'Document': return this.prisma.document.findFirst({ where: scopeToOrganisation(user.organisationId, { id }), select: { reference: true, title: true, careHomeId: true } });
      case 'Incident': return this.prisma.incident.findFirst({ where: where('incident:view'), select: { reference: true, title: true, careHomeId: true } });
      case 'Complaint': {
        const row = await this.prisma.complaint.findFirst({ where: where('complaint:view'), select: { reference: true, category: true, careHomeId: true } });
        return row ? { reference: row.reference, title: `${row.category} complaint`, careHomeId: row.careHomeId } : null;
      }
      case 'TrainingCourse': {
        if (!user.access.organisation.includes('workforce:view')) return null;
        const row = await this.prisma.trainingCourse.findFirst({ where: scopeToOrganisation(user.organisationId, { id }), select: { code: true, name: true } });
        return row ? { reference: row.code, title: row.name, careHomeId: null } : null;
      }
      default: return null;
    }
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Filters shared by the list and the dashboard counts. */
  private baseWhere(user: RequestUser, query: EvidenceRegisterQueryDto) {
    return {
      ...scopeToOrganisation(user.organisationId),
      ...this.evidence.visibleHomes(user),
      deletedAt: null,
      ...(query.evidenceId ? { id: query.evidenceId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(query.domain ? { domains: { has: query.domain as never } } : {}),
      ...(query.supportsType && query.supportsId ? { links: { some: { entityType: query.supportsType, entityId: query.supportsId } } } : {}),
      ...(query.group ? evidenceGroupFilter(query.group as EvidenceGroup) : {}),
    };
  }

  private async requireEvidence(user: RequestUser, id: string) {
    const row = await this.prisma.evidence.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.evidence.visibleHomes(user), deletedAt: null } });
    if (!row) throw new NotFoundException('Evidence not found.');
    return row;
  }

  /** Every target must exist in this organisation. */
  private async assertTargets(organisationId: string, links: EvidenceLinkInputDto[]) {
    const labels = await this.labelsFor(organisationId, links);
    const missing = links.find((link) => !labels.has(`${link.entityType}:${link.entityId}`));
    if (missing) throw new BadRequestException('One of the items you chose to link does not exist.');
  }

  /** A readable label for each linked record, looked up in batches by type. */
  private async labelsFor(organisationId: string, links: Array<{ entityType: string; entityId: string }>): Promise<Map<string, string>> {
    const ids = (type: string) => links.filter((link) => link.entityType === type).map((link) => link.entityId);
    const where = (type: string) => scopeToOrganisation(organisationId, { id: { in: ids(type) } });
    const [requirements, statements, kloes, regulations, audits, actions, outcomes] = await Promise.all([
      this.prisma.complianceRequirement.findMany({ where: where('ComplianceRequirement'), select: { id: true, reference: true, title: true } }),
      this.prisma.qualityStatement.findMany({ where: where('QualityStatement'), select: { id: true, reference: true, title: true } }),
      this.prisma.kloe.findMany({ where: where('Kloe'), select: { id: true, reference: true, question: true } }),
      this.prisma.regulation.findMany({ where: where('Regulation'), select: { id: true, reference: true, title: true } }),
      this.prisma.audit.findMany({ where: where('Audit'), select: { id: true, reference: true, title: true } }),
      this.prisma.correctiveAction.findMany({ where: where('CorrectiveAction'), select: { id: true, reference: true, title: true } }),
      this.prisma.inspectionOutcome.findMany({ where: where('InspectionOutcome'), select: { id: true, reference: true, inspectorBody: true } }),
    ]);
    const map = new Map<string, string>();
    for (const entry of requirements) map.set(`ComplianceRequirement:${entry.id}`, `${entry.reference} ${entry.title}`);
    for (const entry of statements) map.set(`QualityStatement:${entry.id}`, `${entry.reference} ${entry.title}`);
    for (const entry of kloes) map.set(`Kloe:${entry.id}`, `${entry.reference} ${entry.question.slice(0, 80)}`);
    for (const entry of regulations) map.set(`Regulation:${entry.id}`, `${entry.reference} ${entry.title}`);
    for (const entry of audits) map.set(`Audit:${entry.id}`, `${entry.reference} ${entry.title}`);
    for (const entry of actions) map.set(`CorrectiveAction:${entry.id}`, `${entry.reference} ${entry.title}`);
    for (const entry of outcomes) map.set(`InspectionOutcome:${entry.id}`, `${entry.reference} (${entry.inspectorBody})`);
    return map;
  }
}
