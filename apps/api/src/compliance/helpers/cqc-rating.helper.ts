import { CQC_DOMAINS, type CqcDomain, type CqcDomainPerformance, type CqcPerformanceResult, type CqcRating } from '@growthplug-care/shared-types';
import { CQC_NOT_YET_EVIDENCED_STATUSES, CQC_RATING_ORDER, CQC_RATING_THRESHOLDS } from '../constants/cqc-rating.constants';

/** One requirement in one home, reduced to what the rating needs. */
export interface CqcRatingInput {
  cqcDomains: CqcDomain[];
  status: string;
  riskLevel: string;
}

const lowest = (ratings: CqcRating[]): CqcRating | null =>
  ratings.length ? ratings.reduce((worst, rating) => (CQC_RATING_ORDER.indexOf(rating) > CQC_RATING_ORDER.indexOf(worst) ? rating : worst)) : null;

function rateDomain(domain: CqcDomain, inputs: CqcRatingInput[]): CqcDomainPerformance {
  const applicable = inputs.filter((input) => input.status !== 'NOT_APPLICABLE');
  const count = (status: string) => applicable.filter((input) => input.status === status).length;
  const compliant = count('COMPLIANT');
  const partlyCompliant = count('PARTIALLY_COMPLIANT');
  const nonCompliant = count('NON_COMPLIANT');
  const notYetEvidenced = applicable.filter((input) => CQC_NOT_YET_EVIDENCED_STATUSES.includes(input.status)).length;
  const base = { domain, applicable: applicable.length, compliant, partlyCompliant, nonCompliant, notYetEvidenced };

  // Nothing has been assessed, so there is nothing to rate yet.
  if (!applicable.length || notYetEvidenced === applicable.length) {
    return { ...base, rating: null, compliantPercent: applicable.length ? 0 : null, reason: applicable.length ? 'No requirement has been assessed yet.' : 'No requirements are mapped to this domain.' };
  }

  const compliantPercent = Math.round((compliant / applicable.length) * 100);
  let rating = CQC_RATING_THRESHOLDS.find((rule) => compliantPercent >= rule.minimumPercent)?.rating ?? 'INADEQUATE';
  let reason = `${compliantPercent}% of the ${applicable.length} requirements that apply are compliant.`;

  // Serious failures cap the rating, whatever the percentage says.
  const criticalFailures = applicable.filter((input) => input.status === 'NON_COMPLIANT' && input.riskLevel === 'CRITICAL').length;
  const highFailures = applicable.filter((input) => input.status === 'NON_COMPLIANT' && input.riskLevel === 'HIGH').length;
  if (criticalFailures) {
    rating = 'INADEQUATE';
    reason = `${criticalFailures} critical requirement${criticalFailures > 1 ? 's are' : ' is'} not compliant.`;
  } else if (highFailures && CQC_RATING_ORDER.indexOf(rating) < CQC_RATING_ORDER.indexOf('REQUIRES_IMPROVEMENT')) {
    rating = 'REQUIRES_IMPROVEMENT';
    reason = `${highFailures} high-risk requirement${highFailures > 1 ? 's are' : ' is'} not compliant.`;
  } else if (rating === 'OUTSTANDING' && (nonCompliant || partlyCompliant || notYetEvidenced)) {
    rating = 'GOOD';
    reason = 'Outstanding needs every requirement that applies to be compliant.';
  }
  return { ...base, rating, compliantPercent, reason };
}

/**
 * Indicative CQC rating from requirements mapped to a CQC domain. A requirement mapped to several domains counts in
 * each. It uses nothing from the general compliance percentage, so the two stay independent. The overall rating is the
 * lowest rated domain, which is deliberately cautious.
 */
export function computeCqcPerformance(inputs: CqcRatingInput[]): CqcPerformanceResult {
  const domains = CQC_DOMAINS.map((domain) => rateDomain(domain, inputs.filter((input) => input.cqcDomains.includes(domain))));
  const rated = domains.filter((entry) => entry.rating);
  const overall = lowest(rated.map((entry) => entry.rating as CqcRating));
  const weakest = rated.find((entry) => entry.rating === overall);
  return {
    overall,
    overallReason: !overall ? 'Appears once requirements mapped to CQC domains have been assessed.' : `The lowest rated domain sets the overall rating${weakest ? ` (${weakest.domain.toLowerCase().replace('_', '-')})` : ''}.`,
    domains,
    mappedRequirements: inputs.length,
  };
}
