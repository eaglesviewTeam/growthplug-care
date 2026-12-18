import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaService } from '@growthplug-care/db';
import { CQC_DOMAINS, CQC_RATINGS, WORKABLE_ACTION_STATUSES, type CqcDomain, type CqcRating, type InspectionOutcomeView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { diffChanges } from '../audit/helpers/change-diff.helper';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { InspectionOutcomeDto, InspectionOutcomeQueryDto, UpdateInspectionOutcomeDto } from './dto/cqc-assessment.dto';

const REFERENCE_PREFIX = 'OIR';
const ENTITY = 'InspectionOutcome';

type OutcomeRow = Awaited<ReturnType<PrismaService['inspectionOutcome']['findFirstOrThrow']>>;

/** Published results of official inspections, such as CQC visits, kept next to the homes' own mock inspections. */
@Injectable()
export class InspectionOutcomesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly references: ReferenceService,
  ) {}

  async list(user: RequestUser, query: InspectionOutcomeQueryDto): Promise<Paginated<InspectionOutcomeView>> {
    const search = query.search?.trim();
    // Outcomes keep only a home id, so a search by home name first finds the homes it matches.
    const homesByName = search ? await this.prisma.careHome.findMany({ where: { organisationId: user.organisationId, name: { contains: search, mode: 'insensitive' } }, select: { id: true } }) : [];
    const textMatch = searchFilter(search, ['reference', 'inspectorBody', 'summary']);
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'),
      deletedAt: null,
      archivedAt: query.archived === 'true' ? { not: null } : null,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(search ? { OR: [...(textMatch.OR ?? []), ...(homesByName.length ? [{ careHomeId: { in: homesByName.map((home) => home.id) } }] : [])] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.inspectionOutcome.findMany({ where, orderBy: { inspectedAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.inspectionOutcome.count({ where }),
    ]);
    return Pagination.of(await this.views(user, rows), total, query) as unknown as Paginated<InspectionOutcomeView>;
  }

  async get(user: RequestUser, id: string): Promise<InspectionOutcomeView> {
    const row = await this.require(user, id);
    return (await this.views(user, [row]))[0];
  }

  async create(user: RequestUser, dto: InspectionOutcomeDto): Promise<InspectionOutcomeView> {
    this.access.assertHome(user, 'compliance:create', dto.careHomeId);
    const domainRatings = this.cleanDomainRatings(dto.domainRatings);
    this.assertReportUrl(dto.reportUrl);
    const home = await this.prisma.careHome.findFirst({ where: { id: dto.careHomeId, organisationId: user.organisationId }, select: { name: true } });
    if (!home) throw new NotFoundException('Care home not found.');
    const row = await this.prisma.inspectionOutcome.create({
      data: {
        organisationId: user.organisationId, careHomeId: dto.careHomeId, reference: await this.references.next(user.organisationId, REFERENCE_PREFIX), inspectorBody: dto.inspectorBody.trim(),
        inspectedAt: new Date(dto.inspectedAt), publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : null, overallRating: dto.overallRating as never, domainRatings: domainRatings as never,
        summary: dto.summary?.trim() || null, reportUrl: dto.reportUrl?.trim() || null, createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: 'inspection.outcome.recorded', entityType: ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { note: `Outcome recorded: ${row.overallRating.replace(/_/g, ' ').toLowerCase()}` } });
    return (await this.views(user, [row]))[0];
  }

  /** Reports can be corrected after they are saved. Every correction is kept on the trail with its before and after. */
  async update(user: RequestUser, id: string, dto: UpdateInspectionOutcomeDto): Promise<InspectionOutcomeView> {
    const row = await this.require(user, id);
    this.access.assertHome(user, 'compliance:edit', row.careHomeId);
    this.assertReportUrl(dto.reportUrl);
    const domainRatings = dto.domainRatings === undefined ? undefined : this.cleanDomainRatings(dto.domainRatings);
    const data = {
      inspectorBody: dto.inspectorBody?.trim(),
      inspectedAt: dto.inspectedAt ? new Date(dto.inspectedAt) : undefined,
      publishedAt: dto.publishedAt === undefined ? undefined : dto.publishedAt ? new Date(dto.publishedAt) : null,
      overallRating: dto.overallRating,
      summary: dto.summary === undefined ? undefined : dto.summary.trim() || null,
      reportUrl: dto.reportUrl === undefined ? undefined : dto.reportUrl.trim() || null,
    };
    const changes = diffChanges(
      { ...row, overallRating: row.overallRating.replace(/_/g, ' ').toLowerCase() },
      { ...data, overallRating: data.overallRating?.replace(/_/g, ' ').toLowerCase() },
      { inspectorBody: 'Inspected by', inspectedAt: 'Inspected on', publishedAt: 'Report published on', overallRating: 'Overall rating', summary: 'Summary', reportUrl: 'Report link' },
    );
    if (domainRatings !== undefined) {
      const before = (row.domainRatings ?? {}) as Record<string, string>;
      for (const domain of CQC_DOMAINS) {
        if ((before[domain] ?? null) !== (domainRatings[domain] ?? null)) changes.push({ field: `${domain.charAt(0)}${domain.slice(1).toLowerCase()} rating`, from: before[domain] ?? null, to: domainRatings[domain] ?? null });
      }
    }
    const saved = await this.prisma.inspectionOutcome.update({
      where: { id },
      data: { ...data, overallRating: data.overallRating as never, ...(domainRatings === undefined ? {} : { domainRatings: domainRatings as never }), updatedBy: CreatorHelper.resolve(user) },
    });
    if (changes.length) await this.audit.record(user, { action: 'inspection.outcome.edited', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { changes, note: `Edited: ${changes.map((change) => change.field).join(', ')}` } });
    return (await this.views(user, [saved]))[0];
  }

  /** Outcomes are never deleted: an inspection that happened stays on the record. Archiving only removes it from the working list. */
  async archive(user: RequestUser, id: string): Promise<InspectionOutcomeView> {
    const row = await this.require(user, id);
    this.access.assertHome(user, 'compliance:edit', row.careHomeId);
    const saved = await this.prisma.inspectionOutcome.update({ where: { id }, data: { archivedAt: new Date(), archivedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'inspection.outcome.archived', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { note: 'Archived' } });
    return (await this.views(user, [saved]))[0];
  }

  async restore(user: RequestUser, id: string): Promise<InspectionOutcomeView> {
    const row = await this.require(user, id);
    this.access.assertHome(user, 'compliance:edit', row.careHomeId);
    const saved = await this.prisma.inspectionOutcome.update({ where: { id }, data: { archivedAt: null, archivedBy: Prisma.JsonNull } });
    await this.audit.record(user, { action: 'inspection.outcome.restored', entityType: ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { note: 'Restored from the archive' } });
    return (await this.views(user, [saved]))[0];
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.inspectionOutcome.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id, deletedAt: null }), ...this.access.homeFilter(user, 'compliance:view', 'careHomeId') } });
    if (!row) throw new NotFoundException('Inspection outcome not found.');
    return row;
  }

  private assertReportUrl(url: string | undefined) {
    if (url && !/^https:\/\//i.test(url.trim())) throw new BadRequestException('The report link must start with https://');
  }

  private async views(user: RequestUser, rows: OutcomeRow[]): Promise<InspectionOutcomeView[]> {
    const [homes, open] = await Promise.all([
      this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } }),
      this.prisma.correctiveAction.groupBy({ by: ['sourceId'], where: { organisationId: user.organisationId, sourceType: 'INSPECTION', sourceId: { in: rows.map((row) => row.id) }, status: { in: [...WORKABLE_ACTION_STATUSES, 'SUBMITTED'] as never[] } }, _count: { _all: true } }),
    ]);
    return rows.map((row) => this.view(row, homes.find((home) => home.id === row.careHomeId)?.name ?? '', open.find((entry) => entry.sourceId === row.id)?._count._all ?? 0));
  }

  /** Keeps only real domains with real ratings, so a stray key can never reach the page. */
  private cleanDomainRatings(value: Record<string, string> | undefined): Partial<Record<CqcDomain, CqcRating>> {
    const cleaned: Partial<Record<CqcDomain, CqcRating>> = {};
    for (const [domain, rating] of Object.entries(value ?? {})) {
      if (!CQC_DOMAINS.includes(domain as CqcDomain)) continue;
      if (!rating) continue;
      if (!CQC_RATINGS.includes(rating as CqcRating)) throw new BadRequestException(`"${rating}" is not a rating.`);
      cleaned[domain as CqcDomain] = rating as CqcRating;
    }
    return cleaned;
  }

  private view(row: OutcomeRow, careHomeName: string, openActionCount: number): InspectionOutcomeView {
    return {
      id: row.id, reference: row.reference, careHomeId: row.careHomeId, careHomeName, inspectorBody: row.inspectorBody, inspectedAt: row.inspectedAt.toISOString(), publishedAt: row.publishedAt?.toISOString() ?? null,
      overallRating: row.overallRating as CqcRating, domainRatings: (row.domainRatings ?? {}) as InspectionOutcomeView['domainRatings'], summary: row.summary, reportUrl: row.reportUrl, createdAt: row.createdAt.toISOString(),
      archivedAt: row.archivedAt?.toISOString() ?? null, openActionCount,
    };
  }
}
