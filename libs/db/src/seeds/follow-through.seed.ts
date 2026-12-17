import { BENCHMARK_METRICS, FIXED_ANSWER_OPTIONS, RATING_SCALE_MAX, type AuditAnswerType } from '@growthplug-care/shared-types';
import type { PrismaClient } from '../generated-client';
import type { FollowThroughContext, SeedQuestion } from './follow-through.types';
import { DEMO_BENCHMARKS, DEMO_COMPLETED_AUDITS, DEMO_ESCALATION_RULES, DEMO_INSIGHTS, DEMO_NOTIFICATIONS, DEMO_PENDING_REVIEWS } from './demo-follow-through.constants';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const daysFromNow = (days: number) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * DAY);
const pad = (value: number) => String(value).padStart(4, '0');

/** 0 to 1 for a scored answer, null when the answer carries no score (mirrors the API's audit scoring). */
function scoreAnswer(question: SeedQuestion, value: string | null): number | null {
  if (!value) return null;
  const fixed = FIXED_ANSWER_OPTIONS[question.answerType as AuditAnswerType];
  if (fixed) return fixed.find((option) => option.value === value)?.score ?? null;
  if (question.answerType === 'RATING_SCALE') return (Number(value) - 1) / (RATING_SCALE_MAX - 1);
  if (question.answerType === 'SINGLE_CHOICE') {
    const match = question.options?.find((option) => option.label === value);
    return match ? match.score / 100 : null;
  }
  return null;
}

/**
 * Data the app normally only builds up through use — completed audits, approvals waiting, notifications,
 * insights, benchmarks and escalation rules — so every section of the sidebar opens onto something.
 * Returns the counts the caller needs for reference sequences.
 */
export async function seedFollowThrough(prisma: PrismaClient, context: FollowThroughContext): Promise<{ audits: number; findings: number }> {
  const { organisationId, year, homes, users, template } = context;
  const reviewer = { id: users.get('compliance') as string, name: 'Kemi Brown' };

  // Completed audits, with answers, scores and findings.
  let auditNumber = context.auditsSoFar;
  let findingNumber = 0;
  for (const plan of DEMO_COMPLETED_AUDITS) {
    auditNumber++;
    let earned = 0;
    let possible = 0;
    let criticalFailures = 0;
    const answers = template.questions.map((question, index) => {
      const value = plan.answers[index] ?? null;
      const score = scoreAnswer(question, value);
      if (score !== null && question.weight > 0) {
        earned += score * question.weight;
        possible += question.weight;
        if (question.isCritical && score < 1) criticalFailures++;
      }
      return { questionId: question.id, value, score };
    });
    const score = possible ? Math.round((earned / possible) * 100) : 0;
    const submittedAt = daysFromNow(-plan.daysAgo);
    const careHomeId = homes.get(plan.home) as string;
    const audit = await prisma.audit.create({
      data: {
        organisationId, reference: `AUD-${year}-${pad(auditNumber)}`, title: template.name, templateId: template.id, careHomeId,
        auditorId: users.get('auditor') as string, scheduledDate: new Date(submittedAt.getTime() - 2 * DAY), dueDate: new Date(submittedAt.getTime() + 3 * DAY),
        frequency: 'MONTHLY', priority: 'HIGH', status: plan.status, startedAt: new Date(submittedAt.getTime() - DAY), submittedAt,
        score, result: score >= template.passMark && criticalFailures === 0 ? 'PASS' : 'FAIL', criticalFailures,
        approvedById: plan.status === 'APPROVED' ? reviewer.id : null, approvedAt: plan.status === 'APPROVED' ? new Date(submittedAt.getTime() + DAY) : null,
        decisionComments: plan.status === 'APPROVED' ? 'Reviewed and approved.' : null,
        answers: { create: answers.filter((answer) => answer.value !== null).map(({ questionId, value, score: answerScore }) => ({ questionId, value, score: answerScore })) },
      },
    });
    for (const finding of plan.findings) {
      findingNumber++;
      await prisma.auditFinding.create({
        data: { organisationId, auditId: audit.id, questionId: template.questions[finding.questionNumber - 1].id, careHomeId, reference: `FND-${year}-${pad(findingNumber)}`, title: finding.title, description: finding.description, severity: finding.severity },
      });
    }
  }

  // Reviews waiting in the approvals queue.
  for (const pending of DEMO_PENDING_REVIEWS) {
    const requirementId = context.requirementIds[pending.requirementIndex];
    const careHomeId = homes.get(pending.home) as string;
    const assignment = await prisma.complianceAssignment.findFirst({ where: { requirementId, careHomeId } });
    if (!assignment) continue;
    await prisma.complianceReview.create({
      data: {
        organisationId, assignmentId: assignment.id, requirementId, careHomeId, reviewDate: daysFromNow(-1), reviewPeriod: 'Current cycle',
        reviewerId: assignment.ownerId, previousStatus: assignment.status, newStatus: pending.newStatus, comments: pending.comments, approvalStatus: 'PENDING',
      },
    });
  }

  await prisma.notification.createMany({
    data: DEMO_NOTIFICATIONS.map((notification) => {
      const createdAt = new Date(Date.now() - notification.hoursAgo * HOUR);
      return {
        organisationId, userId: users.get(notification.user) as string, type: notification.type, title: notification.title, body: notification.body, link: notification.link,
        careHomeId: notification.home ? homes.get(notification.home) ?? null : null,
        createdAt, readAt: notification.read ? new Date(createdAt.getTime() + HOUR) : null,
      };
    }),
  });

  await prisma.escalationRule.createMany({ data: DEMO_ESCALATION_RULES.map((rule) => ({ organisationId, ...rule, createdBy: reviewer })) });

  for (const insight of DEMO_INSIGHTS) {
    const careHomeId = insight.home ? homes.get(insight.home) ?? null : null;
    await prisma.insight.create({
      data: {
        organisationId, careHomeId, kind: insight.kind, sourceKey: insight.sourceKey, title: insight.title, summary: insight.summary, severity: insight.severity,
        score: insight.score, recommendation: insight.recommendation, status: insight.status, generatedAt: daysFromNow(-1),
        evidence: { requiredPermission: insight.permission, references: [], figures: insight.figures },
        actedById: insight.status === 'ACKNOWLEDGED' ? reviewer.id : null, actedAt: insight.status === 'ACKNOWLEDGED' ? new Date() : null,
      },
    });
  }

  await seedBenchmarks(prisma, organisationId, homes);

  return { audits: auditNumber - context.auditsSoFar, findings: findingNumber };
}

/** Benchmark rows for this month and last. Safe to run again, and to finish a seed that stopped before this step. */
export async function seedBenchmarks(prisma: PrismaClient, organisationId: string, homes: Map<string, string>): Promise<void> {
  // Benchmarks for this month and last, ranked on a simple health score; the daily job recalculates this month from live data.
  const now = new Date();
  const periods = [
    { key: 'current' as const, start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), end: now },
    { key: 'previous' as const, start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)), end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59)) },
  ];
  const entries = Object.entries(DEMO_BENCHMARKS).filter(([code]) => homes.has(code));
  for (const period of periods) {
    const scored = entries.map(([code, figures]) => {
      const values = Object.fromEntries(BENCHMARK_METRICS.map((metric, index) => [metric, figures[period.key][index]])) as Record<string, number>;
      // Percentages count as they are; counts and rates lose 10 points each.
      const parts = BENCHMARK_METRICS.map((metric) => {
        const value = values[metric];
        const percentage = ['complianceScore', 'auditPassRate', 'trainingCompliance', 'acknowledgementCompletion'].includes(metric);
        return { metric, score: Math.max(0, Math.min(100, percentage ? value : 100 - value * 10)) };
      });
      const weakest = parts.reduce((low, part) => (part.score < low.score ? part : low));
      return { code, values, healthScore: Math.round(parts.reduce((sum, part) => sum + part.score, 0) / parts.length), weakestArea: weakest.metric };
    });
    const ordered = [...scored].sort((a, b) => b.healthScore - a.healthScore);
    for (const entry of scored) {
      // An upsert, because the running API's daily job may already have written this month's row while the seed runs.
      const careHomeId = homes.get(entry.code) as string;
      const snapshot = {
        periodEnd: period.end,
        metrics: { values: entry.values, healthScore: entry.healthScore, weakestArea: entry.weakestArea },
        rank: ordered.findIndex((other) => other.healthScore === entry.healthScore) + 1, peerCount: scored.length,
      };
      await prisma.benchmarkSnapshot.upsert({
        where: { organisationId_careHomeId_periodStart: { organisationId, careHomeId, periodStart: period.start } },
        create: { organisationId, careHomeId, periodStart: period.start, ...snapshot },
        update: snapshot,
      });
    }
  }
}
