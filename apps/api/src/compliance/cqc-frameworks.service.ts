import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  CQC_DOMAINS,
  PLATFORM_FRAMEWORKS,
  type AssessmentFrameworkView,
  type CqcDomain,
  type FrameworkBulkResult,
  type PlatformFramework,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { FrameworkBulkDto, FrameworkDto, UpdateFrameworkDto } from './dto/cqc.dto';
import { cleanTags } from './helpers/framework-item.helper';

type FrameworkRow = { id: string; name: string; description: string | null; isActive: boolean; isSample: boolean; itemKind: string; itemLabel: string; isPlatform: boolean; platformKey: string | null };

/**
 * Frameworks as a whole: adding, renaming, archiving and deleting them, uploading many items at once, and resetting a
 * GrowthPlug Care framework to the platform template. A framework an organisation made can be deleted until an
 * inspection uses it, then only archived; a platform framework can be neither.
 */
@Injectable()
export class CqcFrameworksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(organisationId: string): Promise<AssessmentFrameworkView[]> {
    const rows = await this.prisma.assessmentFramework.findMany({
      where: scopeToOrganisation(organisationId),
      orderBy: [{ isPlatform: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { qualityStatements: true, kloes: true } } },
    });
    const usage = await this.usage(organisationId, rows.map((row) => row.id));
    return rows.map((row) => this.view(row, row._count.qualityStatements, row._count.kloes, usage.get(row.id) ?? 0));
  }

  async create(user: RequestUser, dto: FrameworkDto): Promise<AssessmentFrameworkView> {
    await this.assertNameFree(user.organisationId, dto.name);
    const itemKind = dto.itemKind ?? 'STATEMENT';
    const row = await this.prisma.assessmentFramework.create({
      data: { organisationId: user.organisationId, name: dto.name.trim(), description: dto.description, itemKind, itemLabel: dto.itemLabel?.trim() || (itemKind === 'KLOE' ? 'KLOE' : 'Statement'), createdBy: CreatorHelper.resolve(user) },
    });
    await this.audit.record(user, { action: 'compliance.framework.created', entityType: 'AssessmentFramework', entityId: row.id });
    return this.view(row, 0, 0, 0);
  }

  async update(user: RequestUser, id: string, dto: UpdateFrameworkDto): Promise<AssessmentFrameworkView[]> {
    const row = await this.require(user.organisationId, id);
    if (dto.isActive === false && row.isPlatform) throw new ForbiddenException('Frameworks provided by GrowthPlug Care cannot be archived. Archive the items you do not use instead.');
    if (dto.name && dto.name.trim().toLowerCase() !== row.name.toLowerCase()) await this.assertNameFree(user.organisationId, dto.name);
    await this.prisma.assessmentFramework.update({ where: { id }, data: { ...dto, name: dto.name?.trim(), itemLabel: dto.itemLabel?.trim(), updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: dto.isActive === false ? 'compliance.framework.archived' : 'compliance.framework.updated', entityType: 'AssessmentFramework', entityId: id });
    return this.list(user.organisationId);
  }

  /** Deletes a framework nobody has inspected against, with its items. One that has been used must be archived instead. */
  async remove(user: RequestUser, id: string): Promise<AssessmentFrameworkView[]> {
    const row = await this.require(user.organisationId, id);
    if (row.isPlatform) throw new ForbiddenException('Frameworks provided by GrowthPlug Care cannot be deleted.');
    if ((await this.usage(user.organisationId, [id])).get(id)) throw new ConflictException('This framework has been used in an inspection, so it can only be archived.');
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.findMany({ where: { frameworkId: id }, select: { id: true } }),
      this.prisma.kloe.findMany({ where: { frameworkId: id }, select: { id: true } }),
    ]);
    await this.prisma.$transaction([
      this.prisma.frameworkItemVersion.deleteMany({ where: { organisationId: user.organisationId, itemId: { in: [...statements, ...kloes].map((item) => item.id) } } }),
      this.prisma.qualityStatement.deleteMany({ where: { frameworkId: id } }),
      this.prisma.kloe.deleteMany({ where: { frameworkId: id } }),
      this.prisma.assessmentFramework.delete({ where: { id } }),
    ]);
    await this.audit.record(user, { action: 'compliance.framework.deleted', entityType: 'AssessmentFramework', entityId: id, metadata: { name: row.name } });
    return this.list(user.organisationId);
  }

  /**
   * Brings a GrowthPlug Care framework back in line with the platform template: wording and domains of every template
   * item are restored and published, missing items are added, and items the organisation added are archived (never
   * deleted, so inspections that used them keep their history). Questions and evidence the organisation wrote are kept.
   */
  async resetToPlatform(user: RequestUser, id: string): Promise<{ restored: number; added: number; archived: number }> {
    const row = await this.require(user.organisationId, id);
    const template = PLATFORM_FRAMEWORKS.find((entry) => entry.key === row.platformKey);
    if (!row.isPlatform || !template) throw new BadRequestException('Only frameworks provided by GrowthPlug Care can be reset to the platform template.');
    const outcome = await this.applyTemplate(user, row.id, template);
    await this.prisma.assessmentFramework.update({ where: { id }, data: { name: template.name, description: template.description, itemLabel: template.itemLabel, isActive: true, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'compliance.framework.reset', entityType: 'AssessmentFramework', entityId: id, metadata: outcome });
    return outcome;
  }

  /** Adds a GrowthPlug Care framework the organisation does not have yet. */
  async installPlatform(user: RequestUser, key: string): Promise<AssessmentFrameworkView[]> {
    const template = PLATFORM_FRAMEWORKS.find((entry) => entry.key === key);
    if (!template) throw new NotFoundException('That platform framework does not exist.');
    if (await this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(user.organisationId, { platformKey: key }) })) throw new ConflictException('Your organisation already has this framework.');
    await this.assertNameFree(user.organisationId, template.name);
    const row = await this.prisma.assessmentFramework.create({
      data: { organisationId: user.organisationId, name: template.name, description: template.description, itemKind: template.itemKind, itemLabel: template.itemLabel, isPlatform: true, platformKey: key, createdBy: CreatorHelper.resolve(user) },
    });
    await this.applyTemplate(user, row.id, template);
    await this.audit.record(user, { action: 'compliance.framework.installed', entityType: 'AssessmentFramework', entityId: row.id });
    return this.list(user.organisationId);
  }

  /**
   * Adds or updates many items from an uploaded list. Each row is checked on its own, so one bad row does not stop the
   * rest; the reason for every skipped row is returned.
   */
  async bulkUpload(user: RequestUser, id: string, dto: FrameworkBulkDto): Promise<FrameworkBulkResult> {
    const framework = await this.require(user.organisationId, id);
    const isKloe = framework.itemKind === 'KLOE';
    const delegate = (isKloe ? this.prisma.kloe : this.prisma.qualityStatement) as unknown as {
      findMany: (args: object) => Promise<Array<{ id: string; reference: string; sortOrder: number }>>;
      create: (args: object) => Promise<unknown>;
      update: (args: object) => Promise<unknown>;
    };
    const existing = await delegate.findMany({ where: { frameworkId: id }, select: { id: true, reference: true, sortOrder: true } });
    const byReference = new Map(existing.map((entry) => [entry.reference.toLowerCase(), entry]));
    let nextOrder = existing.reduce((highest, entry) => Math.max(highest, entry.sortOrder + 1), 0);
    const result: FrameworkBulkResult = { created: 0, updated: 0, skipped: [] };
    const seen = new Set<string>();

    for (const [index, row] of dto.rows.entries()) {
      const reference = row.reference.trim();
      const key = reference.toLowerCase();
      if (seen.has(key)) { result.skipped.push({ row: index + 1, reason: `Reference ${reference} appears more than once in the upload.` }); continue; }
      seen.add(key);
      const domains = row.domains.filter((domain): domain is CqcDomain => CQC_DOMAINS.includes(domain as CqcDomain));
      const content = {
        domain: domains[0], domains, description: row.description?.trim() || null,
        assessmentQuestions: (row.questions ?? []).map((text) => text.trim()).filter(Boolean).map((text) => ({ text, yesPoints: null, noPoints: null, evidencePoints: null, evidenceRequirement: null })) as never,
        expectedOutcomes: (row.expectedOutcomes ?? []).map((line) => line.trim()).filter(Boolean).join('\n') || null,
        evidenceRequirements: (row.evidenceRequirements ?? []).map((line) => line.trim()).filter(Boolean).join('\n') || null,
        breachIndicators: cleanTags(row.breachIndicators) ?? [],
      };
      const match = byReference.get(key);
      if (match && !dto.updateExisting) { result.skipped.push({ row: index + 1, reason: `${reference} already exists. Tick "update existing" to change it.` }); continue; }
      const heading = isKloe ? { question: row.heading.trim() } : { title: row.heading.trim() };
      if (match) {
        await delegate.update({ where: { id: match.id }, data: { ...content, ...heading, updatedBy: CreatorHelper.resolve(user) } });
        result.updated++;
      } else {
        await delegate.create({ data: { ...content, ...heading, organisationId: user.organisationId, frameworkId: id, reference, sortOrder: nextOrder++, status: dto.publish ? 'PUBLISHED' : 'DRAFT', isActive: true, createdBy: CreatorHelper.resolve(user) } });
        result.created++;
      }
    }
    await this.audit.record(user, { action: 'compliance.framework.bulkUploaded', entityType: 'AssessmentFramework', entityId: id, metadata: { created: result.created, updated: result.updated, skipped: result.skipped.length } });
    return result;
  }

  /** Published items per domain: the counts an administrator sees at the top of the library. An item counts in each of its domains. */
  async summary(organisationId: string, frameworkId?: string): Promise<Array<{ domain: CqcDomain; statements: number; kloes: number }>> {
    const where = scopeToOrganisation(organisationId, { status: 'PUBLISHED' as const, ...(frameworkId ? { frameworkId } : {}) });
    const [statements, kloes] = await Promise.all([
      this.prisma.qualityStatement.findMany({ where, select: { domain: true, domains: true } }),
      this.prisma.kloe.findMany({ where, select: { domain: true, domains: true } }),
    ]);
    const count = (rows: Array<{ domain: CqcDomain; domains: CqcDomain[] }>, domain: CqcDomain) => rows.filter((row) => (row.domains.length ? row.domains : [row.domain]).includes(domain)).length;
    return CQC_DOMAINS.map((domain) => ({ domain, statements: count(statements, domain), kloes: count(kloes, domain) }));
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async applyTemplate(user: RequestUser, frameworkId: string, template: PlatformFramework) {
    const isKloe = template.itemKind === 'KLOE';
    const delegate = (isKloe ? this.prisma.kloe : this.prisma.qualityStatement) as unknown as {
      findMany: (args: object) => Promise<Array<{ id: string; reference: string; status: string }>>;
      create: (args: object) => Promise<unknown>;
      update: (args: object) => Promise<unknown>;
    };
    const existing = await delegate.findMany({ where: { frameworkId }, select: { id: true, reference: true, status: true } });
    const outcome = { restored: 0, added: 0, archived: 0 };
    const templateReferences = new Set(template.items.map((item) => item.reference));
    for (const [index, item] of template.items.entries()) {
      const heading = isKloe ? { question: item.heading } : { title: item.heading };
      const match = existing.find((entry) => entry.reference === item.reference);
      const data = { ...heading, domain: item.domain, domains: [item.domain], sortOrder: index, status: 'PUBLISHED', isActive: true };
      if (match) { await delegate.update({ where: { id: match.id }, data: { ...data, updatedBy: CreatorHelper.resolve(user) } }); outcome.restored++; }
      else { await delegate.create({ data: { ...data, organisationId: user.organisationId, frameworkId, reference: item.reference, createdBy: CreatorHelper.resolve(user) } }); outcome.added++; }
    }
    for (const extra of existing.filter((entry) => !templateReferences.has(entry.reference) && entry.status !== 'ARCHIVED')) {
      await delegate.update({ where: { id: extra.id }, data: { status: 'ARCHIVED', isActive: false } });
      outcome.archived++;
    }
    return outcome;
  }

  /** How many inspections drew on each framework. */
  private async usage(organisationId: string, ids: string[]): Promise<Map<string, number>> {
    const rows = await this.prisma.cqcAssessment.findMany({ where: { organisationId, OR: [{ frameworkId: { in: ids } }, { frameworkIds: { hasSome: ids } }] }, select: { frameworkId: true, frameworkIds: true } });
    const counts = new Map<string, number>();
    for (const row of rows) for (const id of new Set([row.frameworkId, ...row.frameworkIds])) if (ids.includes(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  }

  private view(row: FrameworkRow, statementCount: number, kloeCount: number, inspectionCount: number): AssessmentFrameworkView {
    return {
      id: row.id, name: row.name, description: row.description, isActive: row.isActive, isSample: row.isSample, statementCount, kloeCount,
      itemKind: row.itemKind === 'KLOE' ? 'KLOE' : 'STATEMENT', itemLabel: row.itemLabel, isPlatform: row.isPlatform, inspectionCount,
    };
  }

  private async assertNameFree(organisationId: string, name: string) {
    if (await this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(organisationId, { name: { equals: name.trim(), mode: 'insensitive' } }) })) {
      throw new ConflictException('A framework with this name already exists.');
    }
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.assessmentFramework.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Framework not found.');
    return row;
  }
}
