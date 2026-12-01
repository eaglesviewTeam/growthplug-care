import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  CQC_DOMAINS,
  type AssessmentFrameworkView,
  type CqcDomain,
  type FrameworkItemVersionView,
  type KloeView,
  type QualityStatementView,
  type RegulationDetail,
  type RegulationView,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { FrameworkDto, FrameworkItemsQueryDto, KloeDto, QualityStatementDto, RegulationDto, UpdateFrameworkDto, UpdateKloeDto, UpdateQualityStatementDto, UpdateRegulationDto } from './dto/cqc.dto';

const ACTIVE_REQUIREMENTS = { requirements: { where: { isActive: true } } } as const;
const REGULATION_REFS = { regulations: { select: { id: true, reference: true, title: true }, orderBy: { reference: 'asc' as const } } } as const;
/** Changing any of these changes what an assessor sees, so a published item's version goes up. */
const WORDING_FIELDS = ['title', 'question', 'description', 'assessmentQuestions', 'expectedOutcomes', 'evidenceRequirements', 'domain'] as const;

const asList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

/** The framework catalogue: frameworks, quality statements, KLOEs and regulations that requirements and assessments use. */
@Injectable()
export class CqcCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── frameworks ────────────────────────────────────────────────────────────
  async frameworks(organisationId: string): Promise<AssessmentFrameworkView[]> {
    const rows = await this.prisma.assessmentFramework.findMany({
      where: scopeToOrganisation(organisationId),
      orderBy: { name: 'asc' },
      include: { _count: { select: { qualityStatements: true, kloes: true } } },
    });
    return rows.map((row) => ({ id: row.id, name: row.name, description: row.description, isActive: row.isActive, statementCount: row._count.qualityStatements, kloeCount: row._count.kloes, isSample: row.isSample }));
  }

  async createFramework(user: RequestUser, dto: FrameworkDto): Promise<AssessmentFrameworkView> {
    if (await this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { name: { equals: dto.name, mode: 'insensitive' } }) })) {
      throw new ConflictException('A framework with this name already exists.');
    }
    const row = await this.prisma.assessmentFramework.create({ data: { organisationId: user.organisationId, name: dto.name, description: dto.description, createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.framework.created', entityType: 'AssessmentFramework', entityId: row.id });
    return { id: row.id, name: row.name, description: row.description, isActive: row.isActive, statementCount: 0, kloeCount: 0, isSample: false };
  }

  async updateFramework(user: RequestUser, id: string, dto: UpdateFrameworkDto): Promise<AssessmentFrameworkView[]> {
    await this.require(this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) }), 'Framework');
    await this.prisma.assessmentFramework.update({ where: { id }, data: { ...dto, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.framework.updated', entityType: 'AssessmentFramework', entityId: id });
    return this.frameworks(user.organisationId);
  }

  /** Published items per domain: the counts an administrator sees at the top of the library. */
  async frameworkSummary(organisationId: string, frameworkId?: string): Promise<Array<{ domain: CqcDomain; statements: number; kloes: number }>> {
    const where = scopeToOrganisation(organisationId, { status: 'PUBLISHED' as const, ...(frameworkId ? { frameworkId } : {}) });
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.groupBy({ by: ['domain'], where, _count: true }),
      this.prisma.kloe.groupBy({ by: ['domain'], where, _count: true }),
    ]);
    return CQC_DOMAINS.map((domain) => ({ domain, statements: statements.find((row) => row.domain === domain)?._count ?? 0, kloes: kloes.find((row) => row.domain === domain)?._count ?? 0 }));
  }

  // ── quality statements ────────────────────────────────────────────────────
  async qualityStatements(organisationId: string, query: FrameworkItemsQueryDto = {}): Promise<QualityStatementView[]> {
    const rows = await this.prisma.qualityStatement.findMany({
      where: scopeToOrganisation(organisationId, { ...(query.frameworkId ? { frameworkId: query.frameworkId } : {}), ...(query.domain ? { domain: query.domain as never } : {}) }),
      orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }, { reference: 'asc' }],
      include: { framework: { select: { name: true } }, _count: { select: ACTIVE_REQUIREMENTS }, ...REGULATION_REFS },
    });
    return rows.map((row) => ({
      id: row.id, frameworkId: row.frameworkId, frameworkName: row.framework.name, domain: row.domain, reference: row.reference, title: row.title, description: row.description,
      sortOrder: row.sortOrder, isActive: row.isActive, requirementCount: row._count.requirements, assessmentQuestions: asList(row.assessmentQuestions),
      expectedOutcomes: row.expectedOutcomes, evidenceRequirements: row.evidenceRequirements, version: row.version, status: row.status, regulations: row.regulations,
    }));
  }

  async createQualityStatement(user: RequestUser, dto: QualityStatementDto): Promise<QualityStatementView[]> {
    await this.require(this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.frameworkId }) }), 'Framework');
    if (await this.prisma.qualityStatement.findFirst({ where: { frameworkId: dto.frameworkId, reference: { equals: dto.reference, mode: 'insensitive' } } })) {
      throw new ConflictException('This framework already has a quality statement with that reference.');
    }
    await this.assertRegulations(user.organisationId, dto.regulationIds);
    const { regulationIds, ...fields } = dto;
    const row = await this.prisma.qualityStatement.create({
      data: { ...fields, domain: dto.domain as never, status: (dto.status ?? 'DRAFT') as never, isActive: true, assessmentQuestions: asList(dto.assessmentQuestions) as never, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user), regulations: regulationIds?.length ? { connect: regulationIds.map((id) => ({ id })) } : undefined },
    });
    await this.audit.record(user, { action: 'compliance.qualityStatement.created', entityType: 'QualityStatement', entityId: row.id });
    return this.qualityStatements(user.organisationId, { frameworkId: dto.frameworkId });
  }

  async updateQualityStatement(user: RequestUser, id: string, dto: UpdateQualityStatementDto): Promise<QualityStatementView[]> {
    const existing = await this.require(this.prisma.qualityStatement.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) }), 'Quality statement');
    await this.assertRegulations(user.organisationId, dto.regulationIds);
    const { regulationIds, ...fields } = dto;
    const data = this.versioned(existing, fields);
    await this.keepEarlierVersion(user, 'QualityStatement', existing, data);
    await this.prisma.qualityStatement.update({
      where: { id },
      data: { ...data, domain: dto.domain as never, status: (data['status'] ?? undefined) as never, assessmentQuestions: dto.assessmentQuestions ? (asList(dto.assessmentQuestions) as never) : undefined, updatedBy: CreatorHelper.resolve(user), regulations: regulationIds ? { set: regulationIds.map((regulationId) => ({ id: regulationId })) } : undefined },
    });
    await this.audit.record(user, { action: 'compliance.qualityStatement.updated', entityType: 'QualityStatement', entityId: id });
    return this.qualityStatements(user.organisationId, { frameworkId: existing.frameworkId });
  }

  // ── KLOEs ─────────────────────────────────────────────────────────────────
  async kloes(organisationId: string, query: FrameworkItemsQueryDto = {}): Promise<KloeView[]> {
    const rows = await this.prisma.kloe.findMany({
      where: scopeToOrganisation(organisationId, { ...(query.frameworkId ? { frameworkId: query.frameworkId } : {}), ...(query.domain ? { domain: query.domain as never } : {}) }),
      orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }, { reference: 'asc' }],
      include: { framework: { select: { name: true } }, _count: { select: ACTIVE_REQUIREMENTS }, ...REGULATION_REFS },
    });
    return rows.map((row) => ({
      id: row.id, frameworkId: row.frameworkId, frameworkName: row.framework.name, domain: row.domain, reference: row.reference, question: row.question, description: row.description,
      sortOrder: row.sortOrder, isActive: row.isActive, requirementCount: row._count.requirements, assessmentQuestions: asList(row.assessmentQuestions),
      expectedOutcomes: row.expectedOutcomes, evidenceRequirements: row.evidenceRequirements, version: row.version, status: row.status, regulations: row.regulations,
    }));
  }

  async createKloe(user: RequestUser, dto: KloeDto): Promise<KloeView[]> {
    await this.require(this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.frameworkId }) }), 'Framework');
    if (await this.prisma.kloe.findFirst({ where: { frameworkId: dto.frameworkId, reference: { equals: dto.reference, mode: 'insensitive' } } })) {
      throw new ConflictException('This framework already has a KLOE with that reference.');
    }
    await this.assertRegulations(user.organisationId, dto.regulationIds);
    const { regulationIds, ...fields } = dto;
    const row = await this.prisma.kloe.create({
      data: { ...fields, domain: dto.domain as never, status: (dto.status ?? 'DRAFT') as never, isActive: true, assessmentQuestions: asList(dto.assessmentQuestions) as never, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user), regulations: regulationIds?.length ? { connect: regulationIds.map((id) => ({ id })) } : undefined },
    });
    await this.audit.record(user, { action: 'compliance.kloe.created', entityType: 'Kloe', entityId: row.id });
    return this.kloes(user.organisationId, { frameworkId: dto.frameworkId });
  }

  async updateKloe(user: RequestUser, id: string, dto: UpdateKloeDto): Promise<KloeView[]> {
    const existing = await this.require(this.prisma.kloe.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) }), 'KLOE');
    await this.assertRegulations(user.organisationId, dto.regulationIds);
    const { regulationIds, ...fields } = dto;
    const data = this.versioned(existing, fields);
    await this.keepEarlierVersion(user, 'Kloe', existing, data);
    await this.prisma.kloe.update({
      where: { id },
      data: { ...data, domain: dto.domain as never, status: (data['status'] ?? undefined) as never, assessmentQuestions: dto.assessmentQuestions ? (asList(dto.assessmentQuestions) as never) : undefined, updatedBy: CreatorHelper.resolve(user), regulations: regulationIds ? { set: regulationIds.map((regulationId) => ({ id: regulationId })) } : undefined },
    });
    await this.audit.record(user, { action: 'compliance.kloe.updated', entityType: 'Kloe', entityId: id });
    return this.kloes(user.organisationId, { frameworkId: existing.frameworkId });
  }

  // ── regulations ───────────────────────────────────────────────────────────
  async regulations(organisationId: string): Promise<RegulationView[]> {
    const rows = await this.prisma.regulation.findMany({ where: scopeToOrganisation(organisationId), orderBy: { reference: 'asc' }, include: { _count: { select: ACTIVE_REQUIREMENTS } } });
    return rows.map((row) => this.regulationView(row, row._count.requirements));
  }

  async regulationDetail(organisationId: string, id: string): Promise<RegulationDetail> {
    const row = await this.require(
      this.prisma.regulation.findFirst({
        where: scopeToOrganisation(organisationId, { id }),
        include: {
          _count: { select: ACTIVE_REQUIREMENTS },
          statementLinks: { select: { id: true, reference: true, title: true, domain: true }, orderBy: { reference: 'asc' } },
          kloeLinks: { select: { id: true, reference: true, question: true, domain: true }, orderBy: { reference: 'asc' } },
          versions: { orderBy: { version: 'desc' } },
          requirements: { where: { isActive: true }, select: { assignments: { where: { deletedAt: null }, select: { careHome: { select: { id: true, name: true } } } } } },
        },
      }),
      'Regulation',
    );
    const homes = new Map<string, string>();
    for (const requirement of row.requirements) for (const assignment of requirement.assignments) homes.set(assignment.careHome.id, assignment.careHome.name);
    return {
      ...this.regulationView(row, row._count.requirements),
      statements: row.statementLinks, kloes: row.kloeLinks,
      careHomes: [...homes.entries()].map(([homeId, name]) => ({ id: homeId, name })).sort((left, right) => left.name.localeCompare(right.name)),
      versions: row.versions.map((entry) => ({ version: entry.version, changedByName: entry.changedByName, changedAt: entry.createdAt.toISOString(), title: String((entry.snapshot as { title?: string }).title ?? row.title) })),
    };
  }

  async createRegulation(user: RequestUser, dto: RegulationDto): Promise<RegulationView[]> {
    if (await this.prisma.regulation.findFirst({ where: scopeToOrganisation(user.organisationId, { reference: { equals: dto.reference, mode: 'insensitive' } }) })) {
      throw new ConflictException('A regulation with this reference already exists.');
    }
    const row = await this.prisma.regulation.create({ data: { ...dto, domains: (dto.domains ?? []) as never, organisationId: user.organisationId, createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.regulation.created', entityType: 'Regulation', entityId: row.id });
    return this.regulations(user.organisationId);
  }

  /** Saves the wording as it stood, then applies the change as the next version. */
  async updateRegulation(user: RequestUser, id: string, dto: UpdateRegulationDto): Promise<RegulationView[]> {
    const existing = await this.require(this.prisma.regulation.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) }), 'Regulation');
    const changesWording = (['reference', 'title', 'description', 'expectedEvidence'] as const).some((key) => dto[key] !== undefined && dto[key] !== existing[key]) || (dto.domains && [...dto.domains].sort().join() !== [...existing.domains].sort().join());
    await this.prisma.$transaction(async (tx) => {
      if (changesWording) {
        await tx.regulationVersion.create({
          data: { regulationId: id, version: existing.version, changedById: user.id, changedByName: user.name, snapshot: { reference: existing.reference, title: existing.title, description: existing.description, domains: existing.domains, expectedEvidence: existing.expectedEvidence } },
        });
      }
      await tx.regulation.update({ where: { id }, data: { ...dto, domains: dto.domains as never, version: changesWording ? existing.version + 1 : undefined, isSample: changesWording ? false : undefined, updatedBy: CreatorHelper.resolve(user) } });
    });
    await this.audit.record(user, { action: 'compliance.regulation.updated', entityType: 'Regulation', entityId: id });
    return this.regulations(user.organisationId);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private regulationView(row: { id: string; reference: string; title: string; description: string | null; isActive: boolean; domains: CqcDomain[]; expectedEvidence: string | null; version: number; isSample: boolean }, requirementCount: number): RegulationView {
    return { id: row.id, reference: row.reference, title: row.title, description: row.description, isActive: row.isActive, requirementCount, domains: row.domains, expectedEvidence: row.expectedEvidence, version: row.version, isSample: row.isSample };
  }

  /**
   * Applies an edit to a framework item. Wording changes to a published item raise its version, so assessments that
   * copied the earlier version are left as they were. A status change keeps `isActive` in step: archived means inactive.
   */
  private versioned(existing: Record<string, any>, fields: Record<string, any>): Record<string, any> {
    const data: Record<string, any> = { ...fields };
    const changed = WORDING_FIELDS.some((key) => fields[key] !== undefined && JSON.stringify(fields[key]) !== JSON.stringify(existing[key]));
    const statusAfter = (fields['status'] as string | undefined) ?? existing['status'];
    if (changed && existing['status'] === 'PUBLISHED') data['version'] = existing['version'] + 1;
    if (fields['status']) data['isActive'] = statusAfter !== 'ARCHIVED';
    if (fields['isActive'] === false) { data['status'] = 'ARCHIVED'; }
    if (fields['isActive'] === true && existing['status'] === 'ARCHIVED') { data['status'] = 'PUBLISHED'; }
    return data;
  }

  /** When an edit makes a new version, the wording as it stood is saved first so it can be looked back on. */
  private async keepEarlierVersion(user: RequestUser, itemType: 'QualityStatement' | 'Kloe', existing: Record<string, any>, data: Record<string, any>) {
    if (data['version'] === undefined || data['version'] === existing['version']) return;
    await this.prisma.frameworkItemVersion.upsert({
      where: { itemType_itemId_version: { itemType, itemId: existing['id'], version: existing['version'] } },
      update: {},
      create: {
        organisationId: user.organisationId, itemType, itemId: existing['id'], version: existing['version'], changedById: user.id, changedByName: user.name,
        snapshot: { reference: existing['reference'], domain: existing['domain'], heading: existing['title'] ?? existing['question'], description: existing['description'], assessmentQuestions: asList(existing['assessmentQuestions']), expectedOutcomes: existing['expectedOutcomes'], evidenceRequirements: existing['evidenceRequirements'] },
      },
    });
  }

  /** The earlier versions of a quality statement or KLOE, newest first, with the version now in use on top. */
  async itemVersions(organisationId: string, itemType: 'QualityStatement' | 'Kloe', id: string): Promise<FrameworkItemVersionView[]> {
    const current = itemType === 'Kloe'
      ? await this.require(this.prisma.kloe.findFirst({ where: scopeToOrganisation(organisationId, { id }) }), 'KLOE')
      : await this.require(this.prisma.qualityStatement.findFirst({ where: scopeToOrganisation(organisationId, { id }) }), 'Quality statement');
    const earlier = await this.prisma.frameworkItemVersion.findMany({ where: { organisationId, itemType, itemId: id }, orderBy: { version: 'desc' } });
    const heading = 'title' in current ? current.title : current.question;
    const currentView: FrameworkItemVersionView = {
      version: current.version, current: true, changedByName: null, changedAt: current.updatedAt.toISOString(), reference: current.reference, heading,
      description: current.description, assessmentQuestions: asList(current.assessmentQuestions), expectedOutcomes: current.expectedOutcomes, evidenceRequirements: current.evidenceRequirements,
    };
    return [currentView, ...earlier.map((entry) => {
      const snap = entry.snapshot as Record<string, any>;
      return { version: entry.version, current: false, changedByName: entry.changedByName, changedAt: entry.createdAt.toISOString(), reference: String(snap['reference'] ?? ''), heading: String(snap['heading'] ?? ''), description: snap['description'] ?? null, assessmentQuestions: asList(snap['assessmentQuestions']), expectedOutcomes: snap['expectedOutcomes'] ?? null, evidenceRequirements: snap['evidenceRequirements'] ?? null };
    })];
  }

  private async assertRegulations(organisationId: string, ids?: string[]) {
    if (ids?.length && (await this.prisma.regulation.count({ where: scopeToOrganisation(organisationId, { id: { in: ids } }) })) !== new Set(ids).size) {
      throw new BadRequestException('One of the selected regulations does not exist.');
    }
  }

  private async require<T>(lookup: Promise<T | null>, label: string): Promise<T> {
    const row = await lookup;
    if (!row) throw new NotFoundException(`${label} not found.`);
    return row;
  }
}
