import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  CQC_ASSESSMENT_STATUSES,
  type CqcAssessmentResult,
  type CqcAssessmentStatus,
  type CqcOverview,
  type CqcOverviewRegulation,
  type CqcRating,
  type FrameworkPerformanceRow,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { ComplianceRegisterService } from './compliance-register.service';
import { renderCqcReport } from './helpers/cqc-report.helper';

const CQC_ACTION_SOURCES = ['CQC_ASSESSMENT', 'INSPECTION', 'REGULATORY_BREACH'] as const;
/** Lowest to highest, so a rating's position is its score. */
const RATING_SCORES: CqcRating[] = ['INADEQUATE', 'REQUIRES_IMPROVEMENT', 'GOOD', 'OUTSTANDING'];
const FINISHED_ACTIONS = ['CLOSED', 'CANCELLED', 'VERIFIED'] as const;

/** Builds the CQC Overview and the CQC report from approved assessments, the register and the improvement actions. */
@Injectable()
export class CqcOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly assessments: CqcAssessmentsService,
    private readonly catalogue: CqcCatalogueService,
    private readonly register: ComplianceRegisterService,
  ) {}

  async overview(user: RequestUser, query: { careHomeId?: string }): Promise<CqcOverview> {
    const org = user.organisationId;
    const homeScope = { ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) };
    const today = startOfUtcDay();

    // One-off trials are a manager's own practice run, so they never feed the overview.
    const counted = { ...scopeToOrganisation(org), ...homeScope, type: { not: 'ONE_OFF_TRIAL' as const } };
    const [approved, all, inProgress] = await Promise.all([
      this.prisma.cqcAssessment.findMany({ where: { ...counted, status: 'APPROVED' }, orderBy: { decidedAt: 'desc' }, include: { items: true } }),
      this.prisma.cqcAssessment.groupBy({ by: ['status'], where: counted, _count: true }),
      this.prisma.cqcAssessment.findMany({ where: { ...counted, status: { in: ['IN_PROGRESS', 'RETURNED'] } }, select: { items: { select: { rating: true, insufficientEvidence: true } } } }),
    ]);

    const latest = approved[0];
    const home = latest ? await this.prisma.careHome.findFirst({ where: { id: latest.careHomeId }, select: { name: true } }) : null;
    const result = latest?.approvedResult as unknown as CqcAssessmentResult | undefined;

    // The most recent approved inspection of each home, so group-level figures are not skewed by old ones.
    const newestPerHome = [...new Map(approved.map((entry) => [entry.careHomeId, entry])).values()];
    const frameworkPerformance = await this.frameworkPerformance(org, newestPerHome.flatMap((entry) => entry.items));

    const answered = inProgress.flatMap((entry) => entry.items);
    const byStatus = Object.fromEntries(CQC_ASSESSMENT_STATUSES.map((status) => [status, all.find((row) => row.status === status)?._count ?? 0])) as Record<CqcAssessmentStatus, number>;

    const [actions, overdueEvidence, overdueReviews, regulatory, official] = await Promise.all([
      this.prisma.correctiveAction.findMany({
        where: { ...scopeToOrganisation(org), ...homeScope, deletedAt: null, status: { notIn: [...FINISHED_ACTIONS] as never[] }, sourceType: { in: [...CQC_ACTION_SOURCES] as never[] } },
        select: { dueDate: true, priority: true },
      }),
      this.prisma.evidence.count({ where: { ...scopeToOrganisation(org), ...(homeScope.careHomeId ? { careHomeId: homeScope.careHomeId as never } : {}), deletedAt: null, expiryDate: { lt: today }, links: { some: { entityType: { in: ['QualityStatement', 'Kloe', 'Regulation'] } } } } }),
      this.prisma.complianceAssignment.count({ where: { ...scopeToOrganisation(org), ...homeScope, nextReviewDate: { lt: today }, status: { not: 'NOT_APPLICABLE' }, requirement: { isActive: true, deletedAt: null, NOT: { cqcDomains: { isEmpty: true } } } } }),
      this.regulatoryPosition(user, query.careHomeId),
      this.prisma.inspectionOutcome.findFirst({ where: { ...scopeToOrganisation(org), ...homeScope, deletedAt: null, archivedAt: null }, orderBy: { inspectedAt: 'desc' } }),
    ]);
    const officialHome = official ? await this.prisma.careHome.findFirst({ where: { id: official.careHomeId }, select: { name: true } }) : null;
    const latestOfficial = official ? { careHomeName: officialHome?.name ?? '', inspectedAt: official.inspectedAt.toISOString(), overallRating: official.overallRating } : null;

    const latestApproved = latest && result ? this.latestApproved(latest, result, home?.name ?? '', newestPerHome, Boolean(query.careHomeId)) : null;
    return {
      latestApproved,
      assessments: { total: all.reduce((sum, row) => sum + row._count, 0), byStatus, completionPercent: answered.length ? Math.round((answered.filter((item) => item.rating || item.insufficientEvidence).length / answered.length) * 100) : null },
      frameworkPerformance, regulatory, latestOfficial,
      improvementActions: { open: actions.length, overdue: actions.filter((action) => action.dueDate < today).length, serious: actions.filter((action) => action.priority === 'CRITICAL' || action.priority === 'HIGH').length },
      overdue: { evidence: overdueEvidence, reviews: overdueReviews },
      lastAssessmentAt: approved[0]?.decidedAt?.toISOString() ?? null,
    };
  }

  /**
   * The rating shown on the overview. One home: that home's newest approved inspection. No home chosen: the average of
   * each home's newest approved rating, labelled "All care homes", dated by the newest approval across them.
   */
  private latestApproved(
    latest: { id: string; name: string; decidedAt: Date | null; updatedAt: Date },
    result: CqcAssessmentResult,
    homeName: string,
    newestPerHome: Array<{ approvedResult: unknown }>,
    homeChosen: boolean,
  ): NonNullable<CqcOverview['latestApproved']> {
    const base = { id: latest.id, name: latest.name, decidedAt: (latest.decidedAt ?? latest.updatedAt).toISOString(), methodologyVersion: result.methodologyVersion };
    const results = newestPerHome.map((entry) => entry.approvedResult as unknown as CqcAssessmentResult).filter(Boolean);
    if (homeChosen || results.length < 2) {
      return { ...base, careHomeName: homeName, homesCounted: 1, overall: result.overall, domains: result.domains.map((entry) => ({ domain: entry.domain, status: entry.status, rating: entry.rating, explanation: entry.explanation })) };
    }
    const average = (ratings: Array<CqcRating | null>): CqcRating | null => {
      const scores = ratings.filter((rating): rating is CqcRating => Boolean(rating)).map((rating) => RATING_SCORES.indexOf(rating) + 1);
      return scores.length ? RATING_SCORES[Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) - 1] : null;
    };
    const overallRating = average(results.map((entry) => entry.overall.rating));
    return {
      ...base,
      careHomeName: 'All care homes',
      homesCounted: results.length,
      overall: { ...result.overall, rating: overallRating, explanation: [`Average of the latest approved inspection of ${results.length} care homes.`] },
      domains: result.domains.map((entry) => {
        const rating = average(results.map((one) => one.domains.find((domain) => domain.domain === entry.domain)?.rating ?? null));
        return { domain: entry.domain, status: entry.status, rating, explanation: [`Average across ${results.length} care homes.`] };
      }),
    };
  }

  /**
   * How each framework's items were rated, one row per framework, so frameworks are never merged together. Every
   * active framework is listed, including those no inspection has used yet.
   */
  private async frameworkPerformance(organisationId: string, items: Array<{ itemKind: string; sourceId: string; rating: string | null }>): Promise<FrameworkPerformanceRow[]> {
    const [frameworks, statements, kloes] = await Promise.all([
      this.prisma.assessmentFramework.findMany({ where: scopeToOrganisation(organisationId, { isActive: true }), orderBy: [{ isPlatform: 'desc' }, { name: 'asc' }], select: { id: true, name: true, itemLabel: true } }),
      this.prisma.qualityStatement.findMany({ where: { organisationId, status: 'PUBLISHED' }, select: { id: true, frameworkId: true } }),
      this.prisma.kloe.findMany({ where: { organisationId, status: 'PUBLISHED' }, select: { id: true, frameworkId: true } }),
    ]);
    const frameworkOf = new Map([...statements, ...kloes].map((entry) => [entry.id, entry.frameworkId]));
    return frameworks.map((framework) => {
      const row: FrameworkPerformanceRow = { frameworkId: framework.id, frameworkName: framework.name, itemLabel: framework.itemLabel, itemsInFramework: [...statements, ...kloes].filter((entry) => entry.frameworkId === framework.id).length, OUTSTANDING: 0, GOOD: 0, REQUIRES_IMPROVEMENT: 0, INADEQUATE: 0, notRated: 0 };
      for (const item of items.filter((entry) => frameworkOf.get(entry.sourceId) === framework.id)) {
        if (item.rating && item.rating in row) row[item.rating as 'GOOD']++;
        else row.notRated++;
      }
      return row;
    });
  }

  /** For each regulation, how the requirements written against it stand in the homes the person can see. */
  private async regulatoryPosition(user: RequestUser, careHomeId?: string): Promise<CqcOverviewRegulation[]> {
    const regulations = await this.prisma.regulation.findMany({
      where: scopeToOrganisation(user.organisationId, { isActive: true }),
      orderBy: { reference: 'asc' },
      select: { id: true, reference: true, title: true, requirements: { where: { isActive: true }, select: { assignments: { where: { deletedAt: null, ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'), ...(careHomeId ? { careHomeId } : {}) }, select: { status: true } } } } },
    });
    return regulations.map((regulation) => {
      const statuses = regulation.requirements.flatMap((requirement) => requirement.assignments.map((assignment) => assignment.status)).filter((status) => status !== 'NOT_APPLICABLE');
      const count = (status: string) => statuses.filter((entry) => entry === status).length;
      const nonCompliant = count('NON_COMPLIANT');
      const partlyCompliant = count('PARTIALLY_COMPLIANT');
      const compliant = count('COMPLIANT');
      const notAssessed = statuses.length - nonCompliant - partlyCompliant - compliant;
      const position = !statuses.length || notAssessed === statuses.length ? 'NOT_ASSESSED' : nonCompliant ? 'BREACH' : partlyCompliant || notAssessed ? 'GAPS' : 'COMPLIANT';
      return { id: regulation.id, reference: regulation.reference, title: regulation.title, requirements: statuses.length, compliant, partlyCompliant, nonCompliant, notAssessed, position } as CqcOverviewRegulation;
    });
  }

  /** The overview as a PDF: ratings with their reasons, inspections, regulatory position and outstanding work. */
  async report(user: RequestUser, query: { careHomeId?: string }): Promise<Buffer> {
    const [overview, indicative, organisation, home] = await Promise.all([
      this.overview(user, query),
      this.register.cqcPerformance(user, query),
      this.prisma.organisation.findFirst({ where: { id: user.organisationId }, select: { legalName: true, tradingName: true } }),
      query.careHomeId ? this.prisma.careHome.findFirst({ where: { id: query.careHomeId, ...scopeToOrganisation(user.organisationId) }, select: { name: true } }) : null,
    ]);
    return renderCqcReport({
      organisationName: organisation?.tradingName || organisation?.legalName || 'Your organisation',
      scopeName: home?.name ?? 'All care homes',
      generatedAt: new Date(),
      overview,
      indicative,
    });
  }
}
