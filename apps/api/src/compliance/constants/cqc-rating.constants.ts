import type { CqcRating } from '@growthplug-care/shared-types';

/**
 * Default rules for the indicative CQC rating. The rating is only an indicator worked out from requirement
 * statuses; it is not a CQC judgement. Each domain is rated from the share of its applicable requirements that
 * are compliant, with caps for serious failures.
 */
export const CQC_RATING_THRESHOLDS: ReadonlyArray<{ minimumPercent: number; rating: CqcRating }> = [
  { minimumPercent: 95, rating: 'OUTSTANDING' },
  { minimumPercent: 80, rating: 'GOOD' },
  { minimumPercent: 60, rating: 'REQUIRES_IMPROVEMENT' },
  { minimumPercent: 0, rating: 'INADEQUATE' },
];

/** Ratings from best to worst, so "the lowest" is the last one present. */
export const CQC_RATING_ORDER: readonly CqcRating[] = ['OUTSTANDING', 'GOOD', 'REQUIRES_IMPROVEMENT', 'INADEQUATE'];

/** Statuses that count as not yet evidenced: no approved assessment, under review, or evidence lapsed. */
export const CQC_NOT_YET_EVIDENCED_STATUSES: readonly string[] = ['NOT_ASSESSED', 'UNDER_REVIEW', 'EXPIRED'];
