import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { type CqcAssessmentResult, type ComplianceReviewView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ComplianceReviewsService } from './compliance-reviews.service';
import { ReviewQueueQueryDto } from './dto/compliance.dto';

const LOADED = 100;

/**
 * One approvals queue for everything that needs a second person: compliance reviews, CQC assessments, evidence waiting
 * to be verified and improvement actions waiting to be verified. Each keeps its own rules (nobody decides their own
 * submission); this only brings them to one place.
 */
@Injectable()
export class ApprovalsQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly reviews: ComplianceReviewsService,
  ) {}

  async queue(user: RequestUser, query: ReviewQueueQueryDto): Promise<Paginated<ComplianceReviewView>> {
    const status = query.approvalStatus ?? 'PENDING';
    const registerQuery = Object.assign(new ReviewQueueQueryDto(), { approvalStatus: status, page: 1, limit: LOADED });
    const register = await this.reviews.queue(user, registerQuery);
    const rows: ComplianceReviewView[] = register.data.map((row) => ({ ...row, source: row.source ?? 'COMPLIANCE_REGISTER' }));
    rows.push(...(await this.assessmentRows(user, status)));
    if (status === 'PENDING') rows.push(...(await this.evidenceRows(user)), ...(await this.actionRows(user)));
    rows.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    return Pagination.of(rows.slice((page - 1) * limit, page * limit), rows.length, query) as unknown as Paginated<ComplianceReviewView>;
  }

  /**
   * Inspections waiting on this person: as the named reviewer, as the named approver, or (for inspections made before
   * those were named) as anyone who may approve in the home. Decided ones are shown to approvers in the home.
   */
  private async assessmentRows(user: RequestUser, status: string): Promise<ComplianceReviewView[]> {
    const organisation = scopeToOrganisation(user.organisationId);
    const approverHomes = this.access.homeFilter(user, 'compliance:approve', 'careHomeId');
    const where = status === 'PENDING'
      ? { ...organisation, OR: [{ status: 'PENDING_REVIEW' as const, reviewerId: user.id }, { status: 'PENDING_APPROVAL' as const, approverId: user.id }, { status: 'PENDING_REVIEW' as const, reviewerId: null, ...approverHomes }] }
      : { ...organisation, ...approverHomes, status: (status === 'APPROVED' ? 'APPROVED' : 'RETURNED') as 'APPROVED' | 'RETURNED' };
    const rows = await this.prisma.cqcAssessment.findMany({ where, orderBy: { updatedAt: 'desc' }, take: LOADED });
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } });
    const people = await this.people(rows.flatMap((row) => [row.submittedById, row.decidedById, row.leadId]));
    return rows.map((row) => {
      const result = (row.status === 'APPROVED' ? row.approvedResult : row.result) as unknown as CqcAssessmentResult | null;
      const stage = row.status === 'PENDING_APPROVAL' ? 'Approve' : row.status === 'PENDING_REVIEW' ? (row.reviewerId ? 'Review' : 'Approve') : null;
      return this.shaped({
        id: row.id, requirementTitle: stage ? `${stage}: ${row.name}` : row.name, careHomeId: row.careHomeId, careHomeName: homes.find((home) => home.id === row.careHomeId)?.name, source: 'CQC_ASSESSMENT',
        framework: row.frameworkKind === 'KLOES' ? 'KLOES' : 'QUALITY_STATEMENTS', cqcDomains: row.domains, ratingSubmitted: result?.overall.rating ?? null,
        reviewerId: row.submittedById ?? row.leadId, reviewerName: people.get(row.submittedById ?? row.leadId) ?? 'Inspection lead', approvalStatus: status === 'PENDING' ? 'PENDING' : (status as 'APPROVED' | 'RETURNED'),
        approvedByName: people.get(row.decidedById ?? '') ?? null, approvedAt: row.decidedAt?.toISOString() ?? null, approvalComments: row.decisionComments, createdAt: (row.reviewedAt ?? row.submittedAt ?? row.createdAt).toISOString(),
        openLink: `/compliance/cqc/assessments/detail/?id=${row.id}`,
      });
    });
  }

  /** Uploaded evidence that nobody has verified yet, other than the person who uploaded it. */
  private async evidenceRows(user: RequestUser): Promise<ComplianceReviewView[]> {
    const rows = await this.prisma.evidence.findMany({
      where: { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'evidence:verify', 'careHomeId'), deletedAt: null, verificationStatus: 'PENDING', links: { some: {} } },
      orderBy: { createdAt: 'desc' }, take: LOADED,
    });
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId ?? '') } }, select: { id: true, name: true } });
    const people = await this.people(rows.map((row) => row.uploadedById));
    return rows.map((row) => this.shaped({
      id: row.id, requirementTitle: row.title, careHomeId: row.careHomeId ?? '', careHomeName: homes.find((home) => home.id === row.careHomeId)?.name ?? 'Organisation-wide', source: 'EVIDENCE_REVIEW',
      cqcDomains: row.domains, reviewerId: row.uploadedById, reviewerName: people.get(row.uploadedById) ?? 'Unknown', approvalStatus: 'PENDING', createdAt: row.createdAt.toISOString(), openLink: '/compliance/cqc/evidence/',
    }));
  }

  /** Improvement actions their owners say are done, waiting for someone else to verify. */
  private async actionRows(user: RequestUser): Promise<ComplianceReviewView[]> {
    const rows = await this.prisma.correctiveAction.findMany({
      where: { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'correctiveAction:verify', 'careHomeId'), deletedAt: null, status: 'SUBMITTED' },
      orderBy: { submittedAt: 'desc' }, take: LOADED,
    });
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } });
    const people = await this.people(rows.map((row) => row.ownerId));
    return rows.map((row) => this.shaped({
      id: row.id, requirementTitle: `${row.reference} ${row.title}`, careHomeId: row.careHomeId, careHomeName: homes.find((home) => home.id === row.careHomeId)?.name, source: 'IMPROVEMENT_ACTION',
      reviewerId: row.ownerId ?? '', reviewerName: people.get(row.ownerId ?? '') ?? 'Unassigned', approvalStatus: 'PENDING', createdAt: (row.submittedAt ?? row.createdAt).toISOString(), openLink: `/actions/detail/?id=${row.id}`,
    }));
  }

  /** Fills the fields a compliance review has and these submissions do not, so every row has the same shape. */
  private shaped(partial: Partial<ComplianceReviewView> & Pick<ComplianceReviewView, 'id' | 'careHomeId' | 'reviewerId' | 'reviewerName' | 'approvalStatus' | 'createdAt'>): ComplianceReviewView {
    return {
      assignmentId: '', requirementId: '', reviewDate: partial.createdAt, reviewPeriod: null, previousStatus: 'NOT_ASSESSED', newStatus: 'NOT_ASSESSED', comments: null, riskAssessment: null, outcome: null,
      identifiedIssues: null, recommendedActions: null, nextReviewDate: null, approvedByName: null, approvedAt: null, approvalComments: null, evidenceCount: 0, actions: [], ...partial,
    } as ComplianceReviewView;
  }

  private async people(ids: Array<string | null>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }
}
