import { DEFAULT_CQC_RATING_RULES, type CqcAssessmentResult, type CqcDomainAssessmentResult, type CqcRatingRules } from './cqc-assessment.types';
import { DEFAULT_CQC_SCORING_RULES } from './cqc-scoring.types';
import { CQC_DOMAINS, type CqcDomain, type CqcRating } from './enums.types';

/** One inspection item as the engine sees it: the rating in force, its points percentage and whether a person chose it. */
export interface EngineItem {
  domains: CqcDomain[];
  rating: CqcRating | null;
  /** Points percentage, when the item was scored in points. */
  score: number | null;
  overridden: boolean;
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
export const CQC_RATING_LABELS: Record<CqcRating, string> = { OUTSTANDING: 'Outstanding', GOOD: 'Good', REQUIRES_IMPROVEMENT: 'Requires improvement', INADEQUATE: 'Inadequate' };
const DOMAIN_LABEL: Record<CqcDomain, string> = { SAFE: 'Safe', EFFECTIVE: 'Effective', CARING: 'Caring', RESPONSIVE: 'Responsive', WELL_LED: 'Well-led' };

const worse = (left: CqcRating, right: CqcRating): CqcRating => (POINTS[left] <= POINTS[right] ? left : right);
const roundTo = (value: number) => Math.round(value * 100) / 100;

/**
 * Rules as stored may come from an earlier version of the engine, before points scoring. Anything missing takes the
 * default, so every stored version can still be read and used.
 */
export function normaliseRatingRules(stored: unknown): CqcRatingRules {
  const value = (stored ?? {}) as Partial<Record<keyof CqcRatingRules, Record<string, unknown>>>;
  const override = (value.override ?? {}) as Record<string, unknown>;
  return {
    scoring: { ...DEFAULT_CQC_SCORING_RULES, ...(value.scoring ?? {}) },
    criteria: { ...DEFAULT_CQC_RATING_RULES.criteria, ...(value.criteria ?? {}) },
    aggregation: { ...DEFAULT_CQC_RATING_RULES.aggregation, ...(value.aggregation ?? {}) },
    risk: { ...DEFAULT_CQC_RATING_RULES.risk, ...(value.risk ?? {}) },
    override: {
      manualReviewWhenInadequate: typeof override['manualReviewWhenInadequate'] === 'boolean' ? override['manualReviewWhenInadequate'] : DEFAULT_CQC_RATING_RULES.override.manualReviewWhenInadequate,
      manualReviewWhenCapped: typeof override['manualReviewWhenCapped'] === 'boolean' ? override['manualReviewWhenCapped'] : DEFAULT_CQC_RATING_RULES.override.manualReviewWhenCapped,
      manualReviewWhenOverridden: typeof override['manualReviewWhenOverridden'] === 'boolean' ? override['manualReviewWhenOverridden'] : DEFAULT_CQC_RATING_RULES.override.manualReviewWhenOverridden,
    },
  } as CqcRatingRules;
}

function ratingFromScore(score: number, rules: CqcRatingRules): CqcRating {
  const { outstandingMinScore, goodMinScore, requiresImprovementMinScore } = rules.criteria;
  if (score >= outstandingMinScore) return 'OUTSTANDING';
  if (score >= goodMinScore) return 'GOOD';
  if (score >= requiresImprovementMinScore) return 'REQUIRES_IMPROVEMENT';
  return 'INADEQUATE';
}

function rateDomain(domain: CqcDomain, input: EngineInput): CqcDomainAssessmentResult {
  const { rules } = input;
  const items = input.items.filter((item) => item.domains.includes(domain));
  const rated = items.filter((item) => item.rating);
  const concerns = input.concerns[domain] ?? { critical: 0, high: 0 };
  const base = { domain, itemsTotal: items.length, itemsRated: rated.length, concerns, evidenceCoveragePercent: null };
  const label = DOMAIN_LABEL[domain];

  if (!rated.length) {
    return { ...base, status: 'NOT_ASSESSED', rating: null, score: null, percent: null, explanation: [`${label}: nothing has been rated yet.`] };
  }

  const scored = rated.filter((item) => item.score !== null);
  const percent = scored.length ? Math.round(scored.reduce((sum, item) => sum + (item.score as number), 0) / scored.length) : null;
  const overridden = rated.filter((item) => item.overridden).length;
  const explanation = [`${rated.length} of ${items.length} items in ${label} are rated${overridden ? `, ${overridden} by a person's own judgement` : ''}.`];
  if (percent !== null) explanation.push(`The items scored ${percent}% of their points on average.`);

  const points = rated.map((item) => POINTS[item.rating as CqcRating]);
  const score = roundTo(rules.aggregation.domainMethod === 'LOWEST' ? Math.min(...points) : points.reduce((sum, value) => sum + value, 0) / points.length);
  let rating = ratingFromScore(score, rules);
  explanation.push(`${rules.aggregation.domainMethod === 'LOWEST' ? 'The lowest' : 'The average'} item rating is ${score} out of 4, which is ${CQC_RATING_LABELS[rating]}.`);

  if (concerns.critical) {
    const capped = worse(rating, rules.risk.criticalConcernCap);
    if (capped !== rating) explanation.push(`${concerns.critical} critical concern${concerns.critical > 1 ? 's' : ''} limit${concerns.critical > 1 ? '' : 's'} this domain to ${CQC_RATING_LABELS[capped]}.`);
    rating = capped;
  }
  if (concerns.high) {
    const capped = worse(rating, rules.risk.highConcernCap);
    if (capped !== rating) explanation.push(`${concerns.high} high-risk concern${concerns.high > 1 ? 's' : ''} limit${concerns.high > 1 ? '' : 's'} this domain to ${CQC_RATING_LABELS[capped]}.`);
    rating = capped;
  }
  return { ...base, status: 'RATED', rating, score, percent, explanation };
}

/**
 * Turns an inspection's item ratings into an indicative result: a rating for each domain with the reasons, an overall
 * rating, and whether a person must review it. An item counts in every domain it belongs to.
 */
export function rateAssessment(input: EngineInput): CqcAssessmentResult {
  const domains = CQC_DOMAINS.filter((domain) => input.domains.includes(domain)).map((domain) => rateDomain(domain, input));
  const ratedDomains = domains.filter((entry) => entry.status === 'RATED' && entry.rating);
  const notAssessed = domains.filter((entry) => entry.status === 'NOT_ASSESSED');
  const { rules } = input;

  let overallRating: CqcRating | null = null;
  const explanation: string[] = [];
  if (ratedDomains.length) {
    const ratings = ratedDomains.map((entry) => entry.rating as CqcRating);
    overallRating = rules.aggregation.overallMethod === 'LOWEST'
      ? ratings.reduce(worse)
      : ratingFromScore(ratings.reduce((sum, value) => sum + POINTS[value], 0) / ratings.length, rules);
    explanation.push(`${rules.aggregation.overallMethod === 'LOWEST' ? 'The lowest rated domain sets' : 'The average of the rated domains gives'} the overall rating: ${CQC_RATING_LABELS[overallRating]}.`);
  }
  if (notAssessed.length) explanation.push(`${notAssessed.map((entry) => DOMAIN_LABEL[entry.domain]).join(', ')} ${notAssessed.length > 1 ? 'have' : 'has'} not been rated yet.`);

  const status = !ratedDomains.length ? 'NOT_ASSESSED' : notAssessed.length ? 'PARTIAL' : 'RATED';

  const reviewReasons: string[] = [];
  if (rules.override.manualReviewWhenInadequate && ratedDomains.some((entry) => entry.rating === 'INADEQUATE')) reviewReasons.push('A domain is rated Inadequate.');
  if (rules.override.manualReviewWhenCapped && ratedDomains.some((entry) => entry.concerns.critical || entry.concerns.high)) reviewReasons.push('A serious concern limited a domain rating.');
  if (rules.override.manualReviewWhenOverridden && input.items.some((item) => item.overridden && item.rating)) reviewReasons.push("At least one item's rating was set by a person instead of by its points.");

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
