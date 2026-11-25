import type { InsightKind, InsightStatus, RiskLevel } from '@growthplug-care/shared-types';
import { SEVERITY_ORDER } from '../constants/insight.constants';

export type UpsertPlan = 'CREATE' | 'REFRESH' | 'REOPEN' | 'SKIP';

/**
 * What to do when a generator proposes an insight that may already exist.
 * - Not stored yet: create it.
 * - Still open (new or acknowledged), or already actioned: refresh its wording, severity and figures, keeping its status.
 * - Dismissed: leave it alone, unless it has got worse by at least one severity step since it was dismissed.
 * - Resolved earlier but the condition is back: open it again.
 */
export function planUpsert(existing: { status: InsightStatus; severity: RiskLevel } | null, candidateSeverity: RiskLevel): UpsertPlan {
  if (!existing) return 'CREATE';
  if (existing.status === 'DISMISSED') return SEVERITY_ORDER[candidateSeverity] > SEVERITY_ORDER[existing.severity] ? 'REOPEN' : 'SKIP';
  if (existing.status === 'RESOLVED') return 'REOPEN';
  return 'REFRESH';
}

/**
 * Stored insights whose condition no longer holds: of the kinds that were generated this run, still-live rows whose key
 * was not proposed again. Dismissed insights stay dismissed.
 */
export function selectResolved(stored: Array<{ id: string; kind: InsightKind; sourceKey: string; status: InsightStatus }>, proposedKeys: Set<string>, generatedKinds: Set<InsightKind>): string[] {
  return stored
    .filter((row) => generatedKinds.has(row.kind) && ['NEW', 'ACKNOWLEDGED', 'ACTIONED'].includes(row.status) && !proposedKeys.has(row.sourceKey))
    .map((row) => row.id);
}

/** True when the new insight is worth a notification: critical, and not one that existed before in an open state. */
export function shouldNotify(plan: UpsertPlan, severity: RiskLevel): boolean {
  return severity === 'CRITICAL' && (plan === 'CREATE' || plan === 'REOPEN');
}
