import type { InsightDetail, InsightEvidence, InsightKind, InsightStatus, InsightSummary, RiskLevel } from '@growthplug-care/shared-types';

interface InsightRow {
  id: string;
  kind: string;
  title: string;
  summary: string;
  severity: string;
  score: number | null;
  status: string;
  careHomeId: string | null;
  generatedAt: Date;
  careHome?: { name: string } | null;
}

export const INSIGHT_INCLUDE = { careHome: { select: { name: true } } } as const;

export function toInsightSummary(row: InsightRow): InsightSummary {
  return {
    id: row.id,
    kind: row.kind as InsightKind,
    title: row.title,
    summary: row.summary,
    severity: row.severity as RiskLevel,
    score: row.score,
    status: row.status as InsightStatus,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome?.name ?? null,
    generatedAt: row.generatedAt.toISOString(),
  };
}

/** Reads the stored evidence column defensively: it is JSON that generators wrote, but a row from an older version may differ. */
export function readEvidence(value: unknown): Partial<InsightEvidence> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Partial<InsightEvidence>) : {};
}

export function toInsightDetail(
  row: InsightRow & { recommendation: string | null; evidence: unknown; actedAt: Date | null; actionNotes: string | null },
  extras: { actionedByName: string | null; permissions: InsightDetail['permissions'] },
): InsightDetail {
  const evidence = readEvidence(row.evidence);
  return {
    ...toInsightSummary(row),
    recommendation: row.recommendation,
    references: evidence.references ?? [],
    figures: evidence.figures ?? {},
    draftRisk: evidence.draftRisk ?? null,
    draftAction: evidence.draftAction ?? null,
    scheduleAudit: evidence.scheduleAudit ?? null,
    actionedByName: extras.actionedByName,
    actedAt: row.actedAt?.toISOString() ?? null,
    actionNotes: row.actionNotes,
    permissions: extras.permissions,
  };
}
