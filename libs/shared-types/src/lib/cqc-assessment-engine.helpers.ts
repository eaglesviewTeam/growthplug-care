import type { CqcAssessmentResult, CqcDomainAssessmentResult, CqcRatingRules } from './cqc-assessment.types';
import { CQC_DOMAINS, type CqcDomain, type CqcRating } from './enums.types';

/** One answered (or unanswered) framework item, with the evidence found behind it. */
export interface EngineItem {
  domain: CqcDomain;
  rating: CqcRating | null;
  insufficientEvidence: boolean;
  evidenceCount: number;
}

/** Serious concerns the engine checks for each domain: failed critical or high-risk requirements and open actions. */
export type EngineConcerns = Record<CqcDomain, { critical: number; high: number }>;

export interface EngineInput {
  domains: CqcDomain[];
  items: EngineItem[];
  concerns: EngineConcerns;
  rules: CqcRatingRules;
  methodology: { version: number; name: string };
}

const POINTS: Record<CqcRating, number> = { OUTSTANDING: 4, GOOD: 3, REQUIRES_IMPROVEMENT: 2, INADEQUATE: 1 };
const BY_POINTS: CqcRating[] = ['INADEQUATE', 'REQUIRES_IMPROVEMENT', 'GOOD', 'OUTSTANDING'];
const LABEL: Record<CqcRating, string> = { OUTSTANDING: 'Outstanding', GOOD: 'Good', REQUIRES_IMPROVEMENT: 'Requires improvement', INADEQUATE: 'Inadequate' };
const DOMAIN_LABEL: Record<CqcDomain, string> = { SAFE: 'Safe', EFFECTIVE: 'Effective', CARING: 'Caring', RESPONSIVE: 'Responsive', WELL_LED: 'Well-led' };

const worse = (left: CqcRating, right: CqcRating): CqcRating => (POINTS[left] <= POINTS[right] ? left : right);
const roundTo = (value: number) => Math.round(value * 100) / 100;

function ratingFromScore(score: number, rules: CqcRatingRules): CqcRating {
  const { outstandingMinScore, goodMinScore, requiresImprovementMinScore } = rules.criteria;
  if (score >= outstandingMinScore) return 'OUTSTANDING';
  if (score >= goodMinScore) return 'GOOD';
  if (score >= requiresImprovementMinScore) return 'REQUIRES_IMPROVEMENT';
  return 'INADEQUATE';
}

function rateDomain(domain: CqcDomain, input: EngineInput): CqcDomainAssessmentResult {
  const { rules } = input;
  const items = input.items.filter((item) => item.domain === domain);
  const rated = items.filter((item) => item.rating && !item.insufficientEvidence);
  const flagged = items.filter((item) => item.insufficientEvidence).length;
  const concerns = input.concerns[domain] ?? { critical: 0, high: 0 };
  const base = { domain, itemsTotal: items.length, itemsRated: rated.length, concerns };
  const label = DOMAIN_LABEL[domain];

  if (!rated.length) {
    return {
      ...base, status: flagged ? 'INSUFFICIENT_EVIDENCE' : 'NOT_ASSESSED', rating: null, score: null, evidenceCoveragePercent: null,
      explanation: [flagged ? `${label}: every response was marked as having insufficient evidence, so no rating is given.` : `${label}: nothing has been assessed yet.`],
    };
  }

  const coverage = Math.round((rated.filter((item) => item.evidenceCount > 0).length / rated.length) * 100);
  const explanation = [`${rated.length} of ${items.length} responses in ${label} are rated${flagged ? `, ${flagged} marked as insufficient evidence` : ''}.`];
  if (coverage < rules.evidence.minimumCoveragePercent && rules.evidence.belowMinimum === 'INSUFFICIENT_EVIDENCE') {
    explanation.push(`Only ${coverage}% of rated responses have evidence behind them; the minimum is ${rules.evidence.minimumCoveragePercent}%, so no rating is given.`);
    return { ...base, status: 'INSUFFICIENT_EVIDENCE', rating: null, score: null, evidenceCoveragePercent: coverage, explanation };
  }

  const points = rated.map((item) => POINTS[item.rating as CqcRating]);
  const score = roundTo(rules.aggregation.domainMethod === 'LOWEST' ? Math.min(...points) : points.reduce((sum, value) => sum + value, 0) / points.length);
  let rating = ratingFromScore(score, rules);
  explanation.push(`${rules.aggregation.domainMethod === 'LOWEST' ? 'The lowest' : 'The average'} response scores ${score} out of 4, which is ${LABEL[rating]}.`);

  if (coverage < rules.evidence.minimumCoveragePercent) {
    const capped = worse(rating, 'GOOD');
    if (capped !== rating) explanation.push(`Evidence coverage is ${coverage}%, below the ${rules.evidence.minimumCoveragePercent}% minimum, so the rating is held at Good.`);
    rating = capped;
  }
  if (concerns.critical) {
    const capped = worse(rating, rules.risk.criticalConcernCap);
    if (capped !== rating) explanation.push(`${concerns.critical} critical concern${concerns.critical > 1 ? 's' : ''} limit${concerns.critical > 1 ? '' : 's'} this domain to ${LABEL[capped]}.`);
    rating = capped;
  }
  if (concerns.high) {
    const capped = worse(rating, rules.risk.highConcernCap);
    if (capped !== rating) explanation.push(`${concerns.high} high-risk concern${concerns.high > 1 ? 's' : ''} limit${concerns.high > 1 ? '' : 's'} this domain to ${LABEL[capped]}.`);
    rating = capped;
  }
  return { ...base, status: 'RATED', rating, score, evidenceCoveragePercent: coverage, explanation };
}

/**
 * Turns an assessment's responses into an indicative result: a rating for each domain with the reasons, an overall
 * rating, and whether a person must review it. It is independent of the general compliance percentage and of the
 * register-based rating, and it never forces a rating when the evidence is not there.
 */
export function rateAssessment(input: EngineInput): CqcAssessmentResult {
  const domains = CQC_DOMAINS.filter((domain) => input.domains.includes(domain)).map((domain) => rateDomain(domain, input));
  const ratedDomains = domains.filter((entry) => entry.status === 'RATED' && entry.rating);
  const insufficient = domains.filter((entry) => entry.status === 'INSUFFICIENT_EVIDENCE');
  const notAssessed = domains.filter((entry) => entry.status === 'NOT_ASSESSED');
  const { rules } = input;

  let overallRating: CqcRating | null = null;
  const explanation: string[] = [];
  if (ratedDomains.length) {
    const ratings = ratedDomains.map((entry) => entry.rating as CqcRating);
    overallRating = rules.aggregation.overallMethod === 'LOWEST'
      ? ratings.reduce(worse)
      : ratingFromScore(ratings.reduce((sum, value) => sum + POINTS[value], 0) / ratings.length, rules);
    explanation.push(`${rules.aggregation.overallMethod === 'LOWEST' ? 'The lowest rated domain sets' : 'The average of the rated domains gives'} the overall rating: ${LABEL[overallRating]}.`);
  }
  if (insufficient.length) explanation.push(`${insufficient.map((entry) => DOMAIN_LABEL[entry.domain]).join(', ')} ${insufficient.length > 1 ? 'have' : 'has'} insufficient evidence and ${insufficient.length > 1 ? 'are' : 'is'} not rated.`);
  if (notAssessed.length) explanation.push(`${notAssessed.map((entry) => DOMAIN_LABEL[entry.domain]).join(', ')} ${notAssessed.length > 1 ? 'have' : 'has'} not been assessed.`);

  const status = !ratedDomains.length ? (insufficient.length ? 'INSUFFICIENT_EVIDENCE' : 'NOT_ASSESSED') : insufficient.length || notAssessed.length ? 'PARTIAL' : 'RATED';

  const reviewReasons: string[] = [];
  if (rules.override.manualReviewWhenInsufficient && insufficient.length) reviewReasons.push('A domain has insufficient evidence for a rating.');
  if (rules.override.manualReviewWhenInadequate && ratedDomains.some((entry) => entry.rating === 'INADEQUATE')) reviewReasons.push('A domain is rated Inadequate.');
  if (rules.override.manualReviewWhenCapped && ratedDomains.some((entry) => entry.concerns.critical || entry.concerns.high)) reviewReasons.push('A serious concern limited a domain rating.');

  return {
    overall: { status, rating: overallRating, explanation },
    domains,
    methodologyVersion: input.methodology.version,
    methodologyName: input.methodology.name,
    requiresManualReview: reviewReasons.length > 0,
    reviewReasons,
    generatedAt: new Date().toISOString(),
  };
}

export const emptyConcerns = (): EngineConcerns => Object.fromEntries(CQC_DOMAINS.map((domain) => [domain, { critical: 0, high: 0 }])) as EngineConcerns;
