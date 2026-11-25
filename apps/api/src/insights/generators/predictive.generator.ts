import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { WORKABLE_ACTION_STATUSES, type RiskLevel } from '@growthplug-care/shared-types';
import { DAY_MS, MAX_PREDICTIONS_PER_KIND, PREDICTION_THRESHOLD } from '../constants/insight.constants';
import { FREQUENCY_DAYS, lateReviewRate, predictComplianceRisk } from '../helpers/compliance-prediction.helper';
import { predictSlippage } from '../helpers/slippage-prediction.helper';
import type { InsightCandidate } from '../interfaces/insight-candidate.interface';
import { daysBetween, groupBy, percent, reference, startOfToday } from './generator.helpers';

const OPEN_AUDIT_PROGRESS: Record<string, number> = { SCHEDULED: 0, IN_PROGRESS: 0.5, RETURNED: 0.6 };

/** Predictive compliance monitoring: requirements, actions and audits that look likely to slip, with the reasons. */
@Injectable()
export class PredictiveGenerator {
  constructor(private readonly prisma: PrismaService) {}

  async generate(organisationId: string): Promise<InsightCandidate[]> {
    const [compliance, actions, audits] = await Promise.all([this.compliance(organisationId), this.actions(organisationId), this.audits(organisationId)]);
    return [...compliance, ...actions, ...audits];
  }

  private async compliance(organisationId: string): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const horizon = new Date(today.getTime() + 45 * DAY_MS);
    const assignments = await this.prisma.complianceAssignment.findMany({
      where: {
        organisationId,
        deletedAt: null,
        status: { not: 'NOT_APPLICABLE' },
        requirement: { isActive: true, deletedAt: null },
        OR: [{ nextReviewDate: { lte: horizon } }, { status: { in: ['NON_COMPLIANT', 'EXPIRED', 'PARTIALLY_COMPLIANT'] } }],
      },
      include: { requirement: { select: { title: true, reference: true, frequency: true } }, careHome: { select: { name: true } } },
      take: 1500,
    });
    if (!assignments.length) return [];
    const ids = assignments.map((assignment) => assignment.id);
    const [reviews, evidence, ownerLoad] = await Promise.all([
      this.prisma.complianceReview.findMany({ where: { organisationId, assignmentId: { in: ids } }, select: { assignmentId: true, reviewDate: true, approvalStatus: true, createdAt: true, approvedAt: true }, orderBy: { createdAt: 'desc' } }),
      this.prisma.evidence.findMany({ where: { organisationId, linkedEntityType: 'ComplianceAssignment', linkedEntityId: { in: ids }, expiryDate: { not: null }, deletedAt: null }, select: { linkedEntityId: true, expiryDate: true } }),
      this.prisma.complianceAssignment.groupBy({ by: ['ownerId'], where: { organisationId, deletedAt: null, ownerId: { not: null }, nextReviewDate: { lte: new Date(today.getTime() + 14 * DAY_MS) } }, _count: { _all: true } }),
    ]);
    const reviewsByAssignment = groupBy(reviews, (review) => review.assignmentId);
    const nearestExpiry = new Map<string, Date>();
    for (const entry of evidence) {
      if (!entry.linkedEntityId || !entry.expiryDate) continue;
      const current = nearestExpiry.get(entry.linkedEntityId);
      if (!current || entry.expiryDate < current) nearestExpiry.set(entry.linkedEntityId, entry.expiryDate);
    }
    const load = new Map(ownerLoad.map((row) => [row.ownerId as string, row._count._all]));

    const candidates: InsightCandidate[] = [];
    for (const assignment of assignments) {
      const history = (reviewsByAssignment.get(assignment.id) ?? []).slice(0, 6);
      const approvalDays = history.filter((review) => review.approvedAt).map((review) => daysBetween(review.createdAt, review.approvedAt as Date));
      const expiry = nearestExpiry.get(assignment.id);
      const prediction = predictComplianceRisk({
        daysToDue: assignment.nextReviewDate ? daysBetween(today, assignment.nextReviewDate) : 30,
        lateReviewRate: lateReviewRate(history.map((review) => review.reviewDate), FREQUENCY_DAYS[assignment.requirement.frequency] ?? null),
        averageApprovalDays: approvalDays.length ? approvalDays.reduce((sum, days) => sum + days, 0) / approvalDays.length : null,
        returnedRate: history.length ? history.filter((review) => review.approvalStatus === 'RETURNED').length / history.length : 0,
        daysToEvidenceExpiry: expiry ? daysBetween(today, expiry) : null,
        ownerOpenReviews: assignment.ownerId ? load.get(assignment.ownerId) ?? 0 : 0,
        status: assignment.status,
        reviewSubmitted: history.some((review) => review.approvalStatus === 'PENDING'),
      });
      if (!prediction.severity || prediction.probability < PREDICTION_THRESHOLD) continue;
      const topReasons = [...prediction.factors].sort((a, b) => b.contribution - a.contribution).filter((factor) => factor.value > 0.3).slice(0, 3).map((factor) => factor.note);
      candidates.push({
        kind: 'PREDICTED_NON_COMPLIANCE',
        sourceKey: `predict:compliance:${assignment.id}`,
        careHomeId: assignment.careHomeId,
        title: `Likely to be missed: ${assignment.requirement.title}`,
        summary: `At ${assignment.careHome.name}, this requirement has a ${percent(prediction.probability)}% likelihood of being missed or going non-compliant. ${topReasons.join('; ')}.`,
        severity: prediction.severity,
        score: percent(prediction.probability),
        recommendation: assignment.ownerId ? 'Ask the owner to prepare the review now, check that evidence is current, and make sure an approver is available.' : 'Give this requirement an owner, then prepare the review and check that evidence is current.',
        evidence: {
          requiredPermission: 'compliance:view',
          references: [reference('ComplianceAssignment', assignment.id, assignment.requirement.reference, assignment.requirement.title, `/compliance/detail/?id=${assignment.id}`)],
          figures: { probabilityPercent: percent(prediction.probability), ...Object.fromEntries(prediction.factors.map((factor) => [factor.label, factor.value])) },
          draftAction: { title: `Complete review: ${assignment.requirement.title}`.slice(0, 160), description: `Predicted to slip. ${topReasons.join('; ')}.`, priority: prediction.severity },
        },
      });
    }
    return candidates.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, MAX_PREDICTIONS_PER_KIND);
  }

  private async actions(organisationId: string): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const rows = await this.prisma.correctiveAction.findMany({
      where: { organisationId, deletedAt: null, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { gt: today } },
      include: { careHome: { select: { name: true } } },
      take: 1500,
    });
    if (!rows.length) return [];
    const workload = await this.prisma.correctiveAction.groupBy({ by: ['ownerId'], where: { organisationId, deletedAt: null, ownerId: { not: null }, status: { in: WORKABLE_ACTION_STATUSES as never[] } }, _count: { _all: true } });
    const load = new Map(workload.map((row) => [row.ownerId as string, row._count._all]));
    const candidates: InsightCandidate[] = [];
    for (const action of rows) {
      const total = Math.max(1, daysBetween(action.raisedAt, action.dueDate));
      const prediction = predictSlippage({
        daysToDue: daysBetween(today, action.dueDate),
        elapsedFraction: Math.min(1, Math.max(0, daysBetween(action.raisedAt, today) / total)),
        progressFraction: action.progress / 100,
        hasOwner: !!action.ownerId,
        ownerOpenItems: action.ownerId ? load.get(action.ownerId) ?? 0 : 0,
        priority: action.priority as RiskLevel,
      });
      if (!prediction.severity || !prediction.reasons.length) continue;
      candidates.push({
        kind: 'PREDICTED_NON_COMPLIANCE',
        sourceKey: `predict:action:${action.id}`,
        careHomeId: action.careHomeId,
        title: `Action may miss its due date: ${action.reference}`,
        summary: `At ${action.careHome.name}, ${action.reference} has a ${percent(prediction.probability)}% likelihood of missing its date: ${prediction.reasons.join('; ')}.`,
        severity: prediction.severity,
        score: percent(prediction.probability),
        recommendation: action.ownerId ? 'Check progress with the owner, agree a plan to finish on time, or move the date with a reason.' : 'Assign an owner to this action today.',
        evidence: { requiredPermission: 'correctiveAction:view', references: [reference('CorrectiveAction', action.id, action.reference, action.reference, `/actions/detail/?id=${action.id}`)], figures: { probabilityPercent: percent(prediction.probability), progress: action.progress } },
      });
    }
    return candidates.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, MAX_PREDICTIONS_PER_KIND);
  }

  private async audits(organisationId: string): Promise<InsightCandidate[]> {
    const today = startOfToday();
    const rows = await this.prisma.audit.findMany({
      where: { organisationId, deletedAt: null, status: { in: ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'] }, dueDate: { gt: today } },
      include: { careHome: { select: { name: true } }, template: { select: { name: true } } },
      take: 1000,
    });
    if (!rows.length) return [];
    const workload = await this.prisma.audit.groupBy({ by: ['auditorId'], where: { organisationId, deletedAt: null, status: { in: ['SCHEDULED', 'IN_PROGRESS', 'RETURNED'] } }, _count: { _all: true } });
    const load = new Map(workload.map((row) => [row.auditorId, row._count._all]));
    const candidates: InsightCandidate[] = [];
    for (const audit of rows) {
      const total = Math.max(1, daysBetween(audit.scheduledDate, audit.dueDate));
      const prediction = predictSlippage({
        daysToDue: daysBetween(today, audit.dueDate),
        elapsedFraction: Math.min(1, Math.max(0, daysBetween(audit.scheduledDate, today) / total)),
        progressFraction: OPEN_AUDIT_PROGRESS[audit.status] ?? 0,
        hasOwner: true,
        ownerOpenItems: load.get(audit.auditorId) ?? 0,
        priority: audit.priority as RiskLevel,
      });
      if (!prediction.severity || !prediction.reasons.length) continue;
      candidates.push({
        kind: 'PREDICTED_NON_COMPLIANCE',
        sourceKey: `predict:audit:${audit.id}`,
        careHomeId: audit.careHomeId,
        title: `Audit may not finish on time: ${audit.reference}`,
        summary: `${audit.template.name} at ${audit.careHome.name} has a ${percent(prediction.probability)}% likelihood of missing its date: ${prediction.reasons.join('; ')}.`,
        severity: prediction.severity,
        score: percent(prediction.probability),
        recommendation: 'Confirm the auditor has time, start the audit, or reschedule it with a reason.',
        evidence: { requiredPermission: 'audit:view', references: [reference('Audit', audit.id, audit.reference, audit.title, `/audits/detail/?id=${audit.id}`)], figures: { probabilityPercent: percent(prediction.probability) } },
      });
    }
    return candidates.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, MAX_PREDICTIONS_PER_KIND);
  }
}
