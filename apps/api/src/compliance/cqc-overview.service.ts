import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  CQC_ASSESSMENT_STATUSES,
  type CqcAssessmentResult,
  type CqcAssessmentStatus,
  type CqcOverview,
  type CqcOverviewRegulation,
  type FrameworkPerformanceRow,
  type RequestUser,
} from '@growthplug-care/shared-types';
import PDFDocument from 'pdfkit';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { ComplianceRegisterService } from './compliance-register.service';

const CQC_ACTION_SOURCES = ['CQC_ASSESSMENT', 'INSPECTION', 'REGULATORY_BREACH'] as const;
const FINISHED_ACTIONS = ['CLOSED', 'CANCELLED', 'VERIFIED'] as const;
const LABEL: Record<string, string> = { OUTSTANDING: 'Outstanding', GOOD: 'Good', REQUIRES_IMPROVEMENT: 'Requires improvement', INADEQUATE: 'Inadequate' };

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
      this.prisma.inspectionOutcome.findFirst({ where: { ...scopeToOrganisation(org), ...homeScope, deletedAt: null }, orderBy: { inspectedAt: 'desc' } }),
    ]);
    const officialHome = official ? await this.prisma.careHome.findFirst({ where: { id: official.careHomeId }, select: { name: true } }) : null;
    const latestOfficial = official ? { careHomeName: officialHome?.name ?? '', inspectedAt: official.inspectedAt.toISOString(), overallRating: official.overallRating } : null;

    return {
      latestApproved: latest && result ? {
        id: latest.id, name: latest.name, careHomeName: home?.name ?? '', decidedAt: (latest.decidedAt ?? latest.updatedAt).toISOString(), overall: result.overall,
        domains: result.domains.map((entry) => ({ domain: entry.domain, status: entry.status, rating: entry.rating, explanation: entry.explanation })), methodologyVersion: result.methodologyVersion,
      } : null,
      assessments: { total: all.reduce((sum, row) => sum + row._count, 0), byStatus, completionPercent: answered.length ? Math.round((answered.filter((item) => item.rating || item.insufficientEvidence).length / answered.length) * 100) : null },
      frameworkPerformance, regulatory, latestOfficial,
      improvementActions: { open: actions.length, overdue: actions.filter((action) => action.dueDate < today).length, serious: actions.filter((action) => action.priority === 'CRITICAL' || action.priority === 'HIGH').length },
      overdue: { evidence: overdueEvidence, reviews: overdueReviews },
      lastAssessmentAt: approved[0]?.decidedAt?.toISOString() ?? null,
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

  /** A short PDF of the overview: ratings with their reasons, completion, regulatory position and open actions. */
  async report(user: RequestUser, query: { careHomeId?: string }): Promise<Buffer> {
    const [overview, indicative] = await Promise.all([this.overview(user, query), this.register.cqcPerformance(user, query)]);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'CQC report' } });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      const heading = (text: string) => doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor('#0b1b4a').text(text).moveDown(0.2);
      const line = (text: string) => doc.font('Helvetica').fontSize(10).fillColor('#222222').text(text);

      doc.font('Helvetica-Bold').fontSize(20).fillColor('#0b1b4a').text('CQC report');
      doc.font('Helvetica').fontSize(10).fillColor('#55608a').text(`Generated ${new Date().toISOString().slice(0, 10)} for your organisation. Ratings are indicative and are not a CQC judgement.`);

      heading('Approved inspection');
      if (overview.latestApproved) {
        const approved = overview.latestApproved;
        line(`${approved.name} at ${approved.careHomeName}, approved ${approved.decidedAt.slice(0, 10)} (rating rules version ${approved.methodologyVersion}).`);
        line(`Overall: ${approved.overall.rating ? LABEL[approved.overall.rating] : 'Not rated'}. ${approved.overall.explanation.join(' ')}`);
        for (const domain of approved.domains) line(`${domain.domain.replace('_', '-')}: ${domain.rating ? LABEL[domain.rating] : domain.status === 'INSUFFICIENT_EVIDENCE' ? 'Insufficient evidence' : 'Not assessed'}. ${domain.explanation.join(' ')}`);
      } else line('No inspection has been approved yet.');

      heading('Indication from the compliance register');
      line(`Based on ${indicative.mappedRequirements} requirement${indicative.mappedRequirements === 1 ? '' : 's'} mapped to CQC domains. This is separate from approved assessments and from the general compliance percentage.`);
      for (const domain of indicative.domains) line(`${domain.domain.replace('_', '-')}: ${domain.rating ? LABEL[domain.rating] : 'Not rated'}. ${domain.reason}`);

      heading('Inspections');
      line(`${overview.assessments.total} in total. ${overview.assessments.byStatus.APPROVED} approved, ${overview.assessments.byStatus.PENDING_REVIEW + overview.assessments.byStatus.PENDING_APPROVAL} waiting for review or approval, ${overview.assessments.byStatus.IN_PROGRESS} in progress.${overview.assessments.completionPercent !== null ? ` ${overview.assessments.completionPercent}% of the items in unfinished assessments are answered.` : ''}`);

      heading('Regulatory position');
      for (const regulation of overview.regulatory) line(`${regulation.reference} ${regulation.title}: ${regulation.position.replace('_', ' ').toLowerCase()} (${regulation.compliant} of ${regulation.requirements} compliant).`);

      heading('Outstanding work');
      line(`${overview.improvementActions.open} open improvement action${overview.improvementActions.open === 1 ? '' : 's'}, ${overview.improvementActions.overdue} overdue, ${overview.improvementActions.serious} high priority or above.`);
      line(`${overview.overdue.evidence} piece${overview.overdue.evidence === 1 ? '' : 's'} of evidence past its review date and ${overview.overdue.reviews} overdue review${overview.overdue.reviews === 1 ? '' : 's'} of CQC-mapped requirements.`);
      doc.end();
    });
  }
}
