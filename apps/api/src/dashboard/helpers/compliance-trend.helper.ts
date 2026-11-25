import { computeComplianceScore } from '../../compliance/helpers/compliance-score.helper';
import type { ComplianceStatus } from '@growthplug-care/shared-types';
import type { MonthWindow, TrendAssignment, TrendReview } from '../interfaces/group-dashboard.interface';

/**
 * The compliance score as at the end of each month, rebuilt from approved reviews.
 *
 * A requirement counts from the month it was assigned. Its status is whatever the latest review approved on or
 * before the month end set, or "not assessed" if none had been. Requirements that are not applicable today are
 * left out throughout. This replays approvals only: a status that later lapsed through the review date passing
 * is not replayed, so older months can read slightly higher than the live score would have at the time.
 * Returns null for a month in which nothing applied.
 */
export function reconstructComplianceTrend(assignments: TrendAssignment[], reviews: TrendReview[], windows: MonthWindow[]): Array<number | null> {
  const reviewsByAssignment = new Map<string, TrendReview[]>();
  for (const review of reviews) reviewsByAssignment.set(review.assignmentId, [...(reviewsByAssignment.get(review.assignmentId) ?? []), review]);
  for (const list of reviewsByAssignment.values()) list.sort((first, second) => first.approvedAt.getTime() - second.approvedAt.getTime());

  const considered = assignments.filter((assignment) => assignment.currentStatus !== 'NOT_APPLICABLE');
  return windows.map((window) => {
    const counts: Partial<Record<ComplianceStatus, number>> = {};
    for (const assignment of considered) {
      if (assignment.createdAt > window.end) continue;
      const decided = (reviewsByAssignment.get(assignment.id) ?? []).filter((review) => review.approvedAt <= window.end);
      const status: ComplianceStatus = decided.length ? decided[decided.length - 1].newStatus : 'NOT_ASSESSED';
      counts[status] = (counts[status] ?? 0) + 1;
    }
    const { score, applicable } = computeComplianceScore(counts);
    return applicable === 0 ? null : score;
  });
}
