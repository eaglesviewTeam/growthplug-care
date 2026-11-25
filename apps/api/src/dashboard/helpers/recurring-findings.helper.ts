import type { GroupRecurringFailure, RiskLevel } from '@growthplug-care/shared-types';
import { RECURRING_FAILURE_LIMIT, RECURRING_FAILURE_MINIMUM } from '../constants/dashboard.constants';
import type { FindingRow } from '../interfaces/group-dashboard.interface';

const SEVERITY_ORDER: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/**
 * Findings that came back on the same audit question more than once, across audits and homes.
 * Most frequent first; the most recent finding supplies the wording.
 */
export function groupRecurringFindings(findings: FindingRow[], homeNames: Map<string, string>): GroupRecurringFailure[] {
  const groups = new Map<string, FindingRow[]>();
  for (const finding of findings) groups.set(finding.questionId, [...(groups.get(finding.questionId) ?? []), finding]);
  return [...groups.entries()]
    .filter(([, rows]) => rows.length >= RECURRING_FAILURE_MINIMUM)
    .map(([questionId, rows]) => {
      const latest = rows.reduce((best, row) => (row.createdAt > best.createdAt ? row : best));
      const severity = rows.reduce<RiskLevel>((highest, row) => (SEVERITY_ORDER.indexOf(row.severity) > SEVERITY_ORDER.indexOf(highest) ? row.severity : highest), 'LOW');
      return {
        questionId,
        title: latest.title,
        occurrences: rows.length,
        auditCount: new Set(rows.map((row) => row.auditId)).size,
        homeNames: [...new Set(rows.map((row) => homeNames.get(row.careHomeId) ?? 'Unknown home'))].sort(),
        highestSeverity: severity,
        lastSeenAt: latest.createdAt.toISOString(),
      };
    })
    .sort((first, second) => second.occurrences - first.occurrences || second.lastSeenAt.localeCompare(first.lastSeenAt))
    .slice(0, RECURRING_FAILURE_LIMIT);
}
