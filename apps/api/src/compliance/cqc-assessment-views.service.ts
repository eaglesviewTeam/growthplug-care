import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  emptyConcerns,
  normaliseQuestions,
  normaliseResponses,
  rateAssessment,
  scoreItem,
  type AttachedEvidence,
  type CqcAssessmentItemView,
  type CqcAssessmentResult,
  type CqcAssessmentSummary,
  type CqcDomain,
  type CqcRating,
  type CqcRatingRules,
  type EngineConcerns,
  type TeamMember,
} from '@growthplug-care/shared-types';
import type { CqcAssessmentRow, CqcAssessmentItemRow } from './interfaces/cqc-assessment-row.interface';

const FINISHED_ACTIONS = ['CLOSED', 'CANCELLED', 'VERIFIED'] as const;

/**
 * Builds what the inspection pages show: summaries for lists, each item with its questions, answers, evidence and live
 * score, and the engine's result. Only reads; the setup and workflow services do the writing.
 */
@Injectable()
export class CqcAssessmentViewsService {
  constructor(private readonly prisma: PrismaService) {}

  async summaries(rows: CqcAssessmentRow[]): Promise<CqcAssessmentSummary[]> {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const [homes, names, totals, answered, frameworks] = await Promise.all([
      this.prisma.careHome.findMany({ where: { id: { in: rows.map((row) => row.careHomeId) } }, select: { id: true, name: true } }),
      this.names(rows.flatMap((row) => [row.leadId, row.reviewerId, row.approverId])),
      this.prisma.cqcAssessmentItem.groupBy({ by: ['assessmentId'], where: { assessmentId: { in: ids } }, _count: true }),
      this.prisma.cqcAssessmentItem.groupBy({ by: ['assessmentId'], where: { assessmentId: { in: ids }, OR: [{ rating: { not: null } }, { insufficientEvidence: true }] }, _count: true }),
      this.prisma.assessmentFramework.findMany({ where: { id: { in: rows.flatMap((row) => [row.frameworkId, ...row.frameworkIds]) } }, select: { id: true, name: true } }),
    ]);
    const member = (id: string | null): TeamMember | null => (id ? { id, name: names.get(id) ?? 'Unknown' } : null);
    return rows.map((row) => {
      const frameworkIds = row.frameworkIds.length ? row.frameworkIds : [row.frameworkId];
      const waitingOn = row.status === 'PENDING_REVIEW' ? member(row.reviewerId) : row.status === 'PENDING_APPROVAL' ? member(row.approverId) : ['IN_PROGRESS', 'RETURNED', 'DRAFT'].includes(row.status) ? member(row.leadId) : null;
      return {
        id: row.id, reference: row.reference, name: row.name, careHomeId: row.careHomeId, careHomeName: homes.find((home) => home.id === row.careHomeId)?.name ?? '',
        frameworkKind: row.frameworkKind, frameworkVersion: row.frameworkVersion, frameworkNames: frameworkIds.map((id) => frameworks.find((entry) => entry.id === id)?.name ?? 'Removed framework'),
        domains: row.domains, periodStart: row.periodStart.toISOString(), periodEnd: row.periodEnd.toISOString(),
        leadId: row.leadId, leadName: names.get(row.leadId) ?? 'Unknown', type: row.type, category: row.category, status: row.status, rating: row.status === 'APPROVED' ? row.overallRating : null,
        itemsTotal: totals.find((entry) => entry.assessmentId === row.id)?._count ?? 0, itemsAnswered: answered.find((entry) => entry.assessmentId === row.id)?._count ?? 0,
        submittedAt: row.submittedAt?.toISOString() ?? null, decidedAt: row.decidedAt?.toISOString() ?? null, waitingOn, seriesId: row.seriesId,
      } as CqcAssessmentSummary;
    });
  }

  async items(row: { id: string; organisationId: string; careHomeId: string }, rules: CqcRatingRules, onlyItemId?: string): Promise<CqcAssessmentItemView[]> {
    const items = await this.prisma.cqcAssessmentItem.findMany({ where: { assessmentId: row.id, ...(onlyItemId ? { id: onlyItemId } : {}) }, orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }] });
    return this.itemViews(row, items, rules);
  }

  async itemViews(row: { organisationId: string; careHomeId: string }, items: CqcAssessmentItemRow[], rules: CqcRatingRules): Promise<CqcAssessmentItemView[]> {
    const parsed = items.map((item) => {
      const questions = normaliseQuestions(item.questions);
      return { item, questions, responses: normaliseResponses(item.answers, questions.length) };
    });
    const attachedIds = [...new Set(parsed.flatMap((entry) => entry.responses.flatMap((response) => response.evidenceIds)))];
    const statementIds = items.filter((item) => item.itemKind === 'STATEMENT').map((item) => item.sourceId);
    const kloeIds = items.filter((item) => item.itemKind === 'KLOE').map((item) => item.sourceId);
    const [evidenceRows, linked, statements, kloes, actions] = await Promise.all([
      this.prisma.evidence.findMany({ where: { id: { in: attachedIds }, organisationId: row.organisationId, deletedAt: null }, select: { id: true, title: true, fileName: true, mimeType: true, verificationStatus: true, expiryDate: true } }),
      this.linkedEvidenceCounts(row.organisationId, row.careHomeId, statementIds, kloeIds),
      this.prisma.qualityStatement.findMany({ where: { id: { in: statementIds } }, select: { id: true, regulations: { select: { id: true, reference: true, title: true } } } }),
      this.prisma.kloe.findMany({ where: { id: { in: kloeIds } }, select: { id: true, regulations: { select: { id: true, reference: true, title: true } } } }),
      this.prisma.correctiveAction.findMany({ where: { id: { in: items.map((item) => item.actionId ?? '').filter(Boolean) } }, select: { id: true, reference: true, status: true } }),
    ]);
    const today = new Date();
    const evidenceById = new Map(evidenceRows.map((entry) => [entry.id, {
      id: entry.id, title: entry.title, fileName: entry.fileName, mimeType: entry.mimeType,
      status: (entry.expiryDate && entry.expiryDate < today ? 'EXPIRED' : entry.verificationStatus) as AttachedEvidence['status'],
    }]));
    const regulationsOf = new Map([...statements, ...kloes].map((entry) => [entry.id, entry.regulations]));

    return parsed.map(({ item, questions, responses }) => {
      // Evidence that has since been deleted no longer counts towards the answer.
      const liveResponses = responses.map((response) => ({ ...response, evidenceIds: response.evidenceIds.filter((id) => evidenceById.has(id)) }));
      const attached = [...new Set(liveResponses.flatMap((response) => response.evidenceIds))].map((id) => evidenceById.get(id) as AttachedEvidence);
      const action = actions.find((entry) => entry.id === item.actionId);
      return {
        id: item.id, itemKind: item.itemKind as 'STATEMENT' | 'KLOE', sourceId: item.sourceId, reference: item.reference, title: item.title, description: item.description,
        domain: item.domain, domains: item.domains.length ? item.domains : [item.domain], questions, responses: liveResponses,
        expectedOutcomes: item.expectedOutcomes, evidenceRequirements: item.evidenceRequirements, breachIndicators: item.breachIndicators, sourceVersion: item.sourceVersion,
        rating: item.rating as CqcRating | null, calculated: scoreItem(questions, liveResponses, rules.scoring), ratingOverridden: item.ratingOverridden, overrideReason: item.overrideReason,
        insufficientEvidence: item.insufficientEvidence, comments: item.comments,
        evidenceCount: attached.length + (linked.get(item.sourceId) ?? 0), evidence: attached, regulations: regulationsOf.get(item.sourceId) ?? [],
        action: action ? { id: action.id, reference: action.reference, status: action.status } : null,
      };
    });
  }

  /** The engine's result for the inspection, from the ratings in force and this home's serious concerns. */
  async compute(row: { organisationId: string; careHomeId: string; domains: CqcDomain[] }, items: Array<Pick<CqcAssessmentItemView, 'domains' | 'rating' | 'ratingOverridden' | 'calculated'>>, rules: CqcRatingRules, methodology: { version: number; name: string }): Promise<CqcAssessmentResult> {
    return rateAssessment({
      domains: row.domains, rules, methodology,
      items: items.map((item) => ({ domains: item.domains, rating: item.rating, score: item.ratingOverridden ? null : item.calculated.score, overridden: item.ratingOverridden })),
      concerns: await this.concerns(row.organisationId, row.careHomeId),
    });
  }

  async names(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }

  /** Verified, in-date evidence already linked to each framework item for the home, directly or through a mapped requirement. */
  private async linkedEvidenceCounts(organisationId: string, careHomeId: string, statementIds: string[], kloeIds: string[]): Promise<Map<string, number>> {
    if (!statementIds.length && !kloeIds.length) return new Map();
    const requirements = await this.prisma.complianceRequirement.findMany({
      where: { organisationId, OR: [{ qualityStatements: { some: { id: { in: statementIds } } } }, { kloes: { some: { id: { in: kloeIds } } } }] },
      select: { id: true, qualityStatements: { select: { id: true } }, kloes: { select: { id: true } } },
    });
    const links = await this.prisma.evidenceLink.findMany({
      where: {
        organisationId,
        OR: [{ entityType: 'QualityStatement', entityId: { in: statementIds } }, { entityType: 'Kloe', entityId: { in: kloeIds } }, { entityType: 'ComplianceRequirement', entityId: { in: requirements.map((entry) => entry.id) } }],
        evidence: { deletedAt: null, verificationStatus: 'VERIFIED', linkedEntityType: { not: 'CqcAssessment' }, OR: [{ careHomeId }, { careHomeId: null }], AND: [{ OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }] }] },
      },
      select: { entityType: true, entityId: true, evidenceId: true },
    });
    const found = new Map<string, Set<string>>();
    const add = (sourceId: string, evidenceId: string) => found.set(sourceId, (found.get(sourceId) ?? new Set()).add(evidenceId));
    for (const link of links) {
      if (link.entityType === 'ComplianceRequirement') {
        const requirement = requirements.find((entry) => entry.id === link.entityId);
        for (const mapped of [...(requirement?.qualityStatements ?? []), ...(requirement?.kloes ?? [])]) add(mapped.id, link.evidenceId);
      } else add(link.entityId, link.evidenceId);
    }
    return new Map([...found.entries()].map(([sourceId, evidenceIds]) => [sourceId, evidenceIds.size]));
  }

  /** Failed critical or high-risk requirements, open serious actions, open serious incidents and overdue complaints, for each domain in this home. */
  private async concerns(organisationId: string, careHomeId: string): Promise<EngineConcerns> {
    const result = emptyConcerns();
    const [failed, actions, incidents, overdueComplaints] = await Promise.all([
      this.prisma.complianceAssignment.findMany({
        where: { organisationId, careHomeId, status: 'NON_COMPLIANT', requirement: { isActive: true, deletedAt: null, riskLevel: { in: ['CRITICAL', 'HIGH'] }, NOT: { cqcDomains: { isEmpty: true } } } },
        select: { requirement: { select: { cqcDomains: true, riskLevel: true } } },
      }),
      this.prisma.correctiveAction.findMany({ where: { organisationId, careHomeId, deletedAt: null, sourceType: 'COMPLIANCE_REVIEW', priority: { in: ['CRITICAL', 'HIGH'] }, status: { notIn: [...FINISHED_ACTIONS] as never[] } }, select: { sourceId: true, priority: true } }),
      this.prisma.incident.findMany({ where: { organisationId, careHomeId, deletedAt: null, status: { not: 'CLOSED' }, severity: { in: ['CRITICAL', 'HIGH'] } }, select: { severity: true } }),
      this.prisma.complaint.count({ where: { organisationId, careHomeId, deletedAt: null, status: { notIn: ['RESOLVED', 'CLOSED'] }, responseDeadline: { lt: new Date() } } }),
    ]);
    for (const entry of failed) for (const domain of entry.requirement.cqcDomains) result[domain][entry.requirement.riskLevel === 'CRITICAL' ? 'critical' : 'high']++;
    const reviews = await this.prisma.complianceReview.findMany({ where: { id: { in: actions.map((action) => action.sourceId ?? '') } }, select: { id: true, requirementId: true } });
    const requirements = await this.prisma.complianceRequirement.findMany({ where: { id: { in: reviews.map((review) => review.requirementId) } }, select: { id: true, cqcDomains: true } });
    for (const action of actions) {
      const requirementId = reviews.find((review) => review.id === action.sourceId)?.requirementId;
      for (const domain of requirements.find((entry) => entry.id === requirementId)?.cqcDomains ?? []) result[domain][action.priority === 'CRITICAL' ? 'critical' : 'high']++;
    }
    // Serious incidents count under Safe and overdue complaints under Responsive.
    for (const incident of incidents) result['SAFE'][incident.severity === 'CRITICAL' ? 'critical' : 'high']++;
    result['RESPONSIVE'].high += overdueComplaints;
    return result;
  }
}
