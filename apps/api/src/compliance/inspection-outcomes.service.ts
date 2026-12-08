import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { CQC_DOMAINS, CQC_RATINGS, type CqcDomain, type CqcRating, type InspectionOutcomeView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { InspectionOutcomeDto, InspectionOutcomeQueryDto } from './dto/cqc-assessment.dto';

const REFERENCE_PREFIX = 'OIR';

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
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'),
      deletedAt: null,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...searchFilter(query.search, ['reference', 'inspectorBody', 'summary']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.inspectionOutcome.findMany({ where, orderBy: { inspectedAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.inspectionOutcome.count({ where }),
    ]);
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } });
    return Pagination.of(rows.map((row) => this.view(row, homes.find((home) => home.id === row.careHomeId)?.name ?? '')), total, query) as unknown as Paginated<InspectionOutcomeView>;
  }

  async create(user: RequestUser, dto: InspectionOutcomeDto): Promise<InspectionOutcomeView> {
    this.access.assertHome(user, 'compliance:create', dto.careHomeId);
    const domainRatings = this.cleanDomainRatings(dto.domainRatings);
    if (dto.reportUrl && !/^https:\/\//i.test(dto.reportUrl.trim())) throw new BadRequestException('The report link must start with https://');
    const home = await this.prisma.careHome.findFirst({ where: { id: dto.careHomeId, organisationId: user.organisationId }, select: { name: true } });
    if (!home) throw new NotFoundException('Care home not found.');
    const row = await this.prisma.inspectionOutcome.create({
      data: {
        organisationId: user.organisationId, careHomeId: dto.careHomeId, reference: await this.references.next(user.organisationId, REFERENCE_PREFIX), inspectorBody: dto.inspectorBody.trim(),
        inspectedAt: new Date(dto.inspectedAt), publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : null, overallRating: dto.overallRating as never, domainRatings: domainRatings as never,
        summary: dto.summary?.trim() || null, reportUrl: dto.reportUrl?.trim() || null, createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.audit.record(user, { action: 'inspection.outcome.recorded', entityType: 'InspectionOutcome', entityId: row.id, careHomeId: row.careHomeId });
    return this.view(row, home.name);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.prisma.inspectionOutcome.findFirst({ where: scopeToOrganisation(user.organisationId, { id, deletedAt: null }) });
    if (!row) throw new NotFoundException('Inspection outcome not found.');
    this.access.assertHome(user, 'compliance:edit', row.careHomeId);
    await this.prisma.inspectionOutcome.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'inspection.outcome.removed', entityType: 'InspectionOutcome', entityId: id, careHomeId: row.careHomeId });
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

  private view(row: { id: string; reference: string; careHomeId: string; inspectorBody: string; inspectedAt: Date; publishedAt: Date | null; overallRating: string; domainRatings: unknown; summary: string | null; reportUrl: string | null; createdAt: Date }, careHomeName: string): InspectionOutcomeView {
    return {
      id: row.id, reference: row.reference, careHomeId: row.careHomeId, careHomeName, inspectorBody: row.inspectorBody, inspectedAt: row.inspectedAt.toISOString(), publishedAt: row.publishedAt?.toISOString() ?? null,
      overallRating: row.overallRating as CqcRating, domainRatings: (row.domainRatings ?? {}) as InspectionOutcomeView['domainRatings'], summary: row.summary, reportUrl: row.reportUrl, createdAt: row.createdAt.toISOString(),
    };
  }
}
