import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  COMPLIANCE_STATUSES,
  type ComplianceAssignmentDetail,
  type ComplianceRegisterRow,
  type ComplianceScore,
  type CqcPerformanceResult,
  type Paginated,
  type RequestUser,
  type LinkedActionView,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { Pagination } from '../common/dto/pagination.dto';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { COMPLIANCE_REVIEW_ENTITY } from './constants/compliance.constants';
import type { RequirementFilterQuery } from './interfaces/compliance-filter.interface';
import { computeCqcPerformance } from './helpers/cqc-rating.helper';
import { RegisterQueryDto, ScoreQueryDto } from './dto/compliance.dto';
import { computeComplianceScore } from './helpers/compliance-score.helper';
import { REGISTER_INCLUDE, toRegisterRow, toRequirementSummary, toReviewView } from './helpers/compliance.mapper';

/** Reads: the register, a requirement-in-a-home with its history, and the score. */
@Injectable()
export class ComplianceRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async register(user: RequestUser, query: RegisterQueryDto): Promise<Paginated<ComplianceRegisterRow>> {
    const today = startOfUtcDay();
    const base = await this.assignmentWhere(user, query);
    const where = {
      ...base,
      ...enumFilter(query.status, COMPLIANCE_STATUSES, 'status'),
      ...(query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.mine === 'true' ? { ownerId: user.id } : {}),
      ...(query.overdue === 'true' ? { nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' as const } } : {}),
      ...(query.awaitingApproval === 'true' ? { reviews: { some: { approvalStatus: 'PENDING' as const } } } : {}),
      ...(query.search?.trim() ? { requirement: { ...base.requirement, ...searchFilter(query.search, ['title', 'reference']) } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.complianceAssignment.findMany({
        where,
        include: REGISTER_INCLUDE,
        orderBy: [{ nextReviewDate: 'asc' }, { createdAt: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.complianceAssignment.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toRegisterRow(row, today)), total, query) as unknown as Paginated<ComplianceRegisterRow>;
  }

  async detail(user: RequestUser, assignmentId: string): Promise<ComplianceAssignmentDetail> {
    const today = startOfUtcDay();
    const row = await this.prisma.complianceAssignment.findFirst({
      where: { ...scopeToOrganisation(user.organisationId, { id: assignmentId }), ...this.access.homeFilter(user, 'compliance:view') },
      include: REGISTER_INCLUDE,
    });
    if (!row) throw new NotFoundException('Compliance record not found.');
    const reviews = await this.prisma.complianceReview.findMany({ where: { assignmentId }, orderBy: { createdAt: 'desc' } });
    const personIds = reviews.flatMap((review) => [review.reviewerId, review.approvedById]).filter((id): id is string => !!id);
    const people = await this.prisma.user.findMany({ where: { id: { in: [...new Set(personIds)] } }, select: { id: true, displayName: true } });
    const names = new Map(people.map((person) => [person.id, person.displayName]));
    const evidence = await this.prisma.evidence.groupBy({
      by: ['linkedEntityId'],
      where: { organisationId: user.organisationId, linkedEntityType: COMPLIANCE_REVIEW_ENTITY, linkedEntityId: { in: reviews.map((review) => review.id) } },
      _count: true,
    });
    const counts = new Map(evidence.map((entry) => [entry.linkedEntityId, entry._count]));
    const linked = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'COMPLIANCE_REVIEW', sourceId: { in: reviews.map((review) => review.id) } }, select: { id: true, reference: true, status: true, sourceId: true }, orderBy: { createdAt: 'asc' } });
    const actions = new Map<string, LinkedActionView[]>();
    for (const action of linked) actions.set(action.sourceId, [...(actions.get(action.sourceId) ?? []), { id: action.id, reference: action.reference, status: action.status }]);
    return {
      row: toRegisterRow(row, today),
      requirement: toRequirementSummary(row.requirement),
      ownerId: row.ownerId,
      reviews: reviews.map((review) => toReviewView(review, names, counts, actions)),
    };
  }

  async score(user: RequestUser, query: ScoreQueryDto): Promise<ComplianceScore> {
    return this.scoreFor(user, query);
  }

  /** Counts by status across the homes the user may see, then scores them. */
  async scoreFor(user: RequestUser, query: ScoreQueryDto & { careHomeIds?: string[] }): Promise<ComplianceScore> {
    const where = { ...(await this.assignmentWhere(user, query)), ...(query.careHomeIds ? { careHomeId: { in: query.careHomeIds } } : {}) };
    const groups = await this.prisma.complianceAssignment.groupBy({ by: ['status'], where, _count: true });
    return computeComplianceScore(Object.fromEntries(groups.map((group) => [group.status, group._count])));
  }

  /** The filter every register-style read shares: organisation, permitted homes, region, category. */
  /** Which homes the user may see, narrowed by an optional home or region. */
  private scopeFilter(user: RequestUser, query: { careHomeId?: string; regionId?: string }) {
    const visibleHomes = this.access.scope(user, 'compliance:view');
    let careHomeFilter: Record<string, unknown> = visibleHomes.all ? {} : { in: visibleHomes.homeIds };
    if (query.careHomeId) {
      careHomeFilter = visibleHomes.all || visibleHomes.homeIds.includes(query.careHomeId) ? { equals: query.careHomeId } : { in: [] };
    }
    return {
      ...scopeToOrganisation(user.organisationId),
      ...(Object.keys(careHomeFilter).length ? { careHomeId: careHomeFilter } : {}),
      ...(query.regionId ? { careHome: { regionId: query.regionId } } : {}),
    };
  }

  async assignmentWhere(user: RequestUser, query: RequirementFilterQuery & { careHomeId?: string; regionId?: string }) {
    return { ...this.scopeFilter(user, query), requirement: await this.requirementFilter(user, query) };
  }

  /** Indicative CQC rating from requirements mapped to a CQC domain, for the homes the user can see. */
  async cqcPerformance(user: RequestUser, query: { careHomeId?: string; regionId?: string }): Promise<CqcPerformanceResult> {
    const rows = await this.prisma.complianceAssignment.findMany({
      where: { ...this.scopeFilter(user, query), requirement: { deletedAt: null, isActive: true, NOT: { cqcDomains: { isEmpty: true } } } },
      select: { status: true, requirement: { select: { cqcDomains: true, riskLevel: true } } },
    });
    return computeCqcPerformance(rows.map((row) => ({ status: row.status, riskLevel: row.requirement.riskLevel, cqcDomains: row.requirement.cqcDomains })));
  }

  private async requirementFilter(user: RequestUser, query: RequirementFilterQuery & { careHomeId?: string; regionId?: string }) {
    const frameworkLinks = query.frameworkId
      ? { AND: [{ OR: [{ qualityStatements: { some: { frameworkId: query.frameworkId } } }, { kloes: { some: { frameworkId: query.frameworkId } } }] }] }
      : {};
    // Filter by indicative rating: keep requirements mapped to a domain that currently has that rating.
    let ratedDomains: object = {};
    if (query.indicativeRating) {
      const performance = await this.cqcPerformance(user, query);
      const domains = performance.domains.filter((entry) => entry.rating === query.indicativeRating).map((entry) => entry.domain);
      ratedDomains = domains.length ? { cqcDomains: { hasSome: domains } } : { id: { in: [] } };
    }
    return {
      deletedAt: null,
      isActive: true,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.riskLevel ? { riskLevel: query.riskLevel as never } : {}),
      ...(query.cqcDomain ? { cqcDomains: { has: query.cqcDomain as never } } : {}),
      ...(query.regulationId ? { regulations: { some: { id: query.regulationId } } } : {}),
      ...(query.qualityStatementId ? { qualityStatements: { some: { id: query.qualityStatementId } } } : {}),
      ...(query.kloeId ? { kloes: { some: { id: query.kloeId } } } : {}),
      ...frameworkLinks,
      ...ratedDomains,
    };
  }
}
