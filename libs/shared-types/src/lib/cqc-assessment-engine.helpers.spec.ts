import { DEFAULT_CQC_RATING_RULES } from './cqc-assessment.types';
import type { CqcDomain, CqcRating } from './enums.types';
import { emptyConcerns, normaliseRatingRules, rateAssessment, type EngineItem } from './cqc-assessment-engine.helpers';

const item = (domain: CqcDomain | CqcDomain[], rating: CqcRating | null, score: number | null = 60, overridden = false): EngineItem => ({ domains: Array.isArray(domain) ? domain : [domain], rating, score, overridden });
const run = (items: EngineItem[], concerns = emptyConcerns(), rules = DEFAULT_CQC_RATING_RULES, domains: CqcDomain[] = ['SAFE', 'CARING']) =>
  rateAssessment({ domains, items, concerns, rules, methodology: { version: 3, name: 'Default' } });
const safe = (result: ReturnType<typeof run>) => result.domains.find((entry) => entry.domain === 'SAFE');
const caring = (result: ReturnType<typeof run>) => result.domains.find((entry) => entry.domain === 'CARING');

describe('rateAssessment', () => {
  it('rates a domain from the average of its item ratings, with the average points percentage', () => {
    const result = run([item('SAFE', 'GOOD', 60), item('SAFE', 'OUTSTANDING', 80), item('SAFE', 'GOOD', 55)]);
    expect(safe(result)).toMatchObject({ status: 'RATED', rating: 'GOOD', score: 3.33, percent: 65 });
    expect(safe(result)?.explanation.join(' ')).toContain('average');
  });

  it('can rate by the weakest item instead', () => {
    const rules = { ...DEFAULT_CQC_RATING_RULES, aggregation: { ...DEFAULT_CQC_RATING_RULES.aggregation, domainMethod: 'LOWEST' as const } };
    expect(safe(run([item('SAFE', 'OUTSTANDING'), item('SAFE', 'REQUIRES_IMPROVEMENT')], emptyConcerns(), rules))?.rating).toBe('REQUIRES_IMPROVEMENT');
  });

  it('counts an item in every domain it belongs to', () => {
    const result = run([item(['SAFE', 'CARING'], 'GOOD')]);
    expect(safe(result)?.rating).toBe('GOOD');
    expect(caring(result)?.rating).toBe('GOOD');
  });

  it('leaves unrated items out of the rating', () => {
    expect(safe(run([item('SAFE', 'GOOD'), item('SAFE', null, null)]))).toMatchObject({ itemsTotal: 2, itemsRated: 1, rating: 'GOOD' });
  });

  it('caps a domain when there is a serious concern', () => {
    const concerns = { ...emptyConcerns(), SAFE: { critical: 1, high: 0 } };
    const result = run([item('SAFE', 'OUTSTANDING'), item('SAFE', 'OUTSTANDING')], concerns);
    expect(safe(result)?.rating).toBe('INADEQUATE');
    expect(result.requiresManualReview).toBe(true);
    expect(safe(result)?.explanation.join(' ')).toContain('critical concern');
  });

  it('asks for a closer look when a person overrode an item rating', () => {
    const result = run([item('SAFE', 'GOOD', null, true)]);
    expect(result.requiresManualReview).toBe(true);
    expect(result.reviewReasons.join(' ')).toContain('set by a person');
  });

  it('takes the lowest domain as the overall rating by default, and says so', () => {
    const result = run([item('SAFE', 'OUTSTANDING'), item('CARING', 'REQUIRES_IMPROVEMENT')]);
    expect(result.overall).toMatchObject({ status: 'RATED', rating: 'REQUIRES_IMPROVEMENT' });
    expect(result.overall.explanation.join(' ')).toContain('lowest');
  });

  it('is partial when a domain is not rated, and not assessed when nothing is', () => {
    expect(run([item('SAFE', 'GOOD')]).overall.status).toBe('PARTIAL');
    expect(run([]).overall).toMatchObject({ status: 'NOT_ASSESSED', rating: null });
  });

  it('records the methodology version used', () => {
    expect(run([item('SAFE', 'GOOD')])).toMatchObject({ methodologyVersion: 3, methodologyName: 'Default' });
  });
});

describe('normaliseRatingRules', () => {
  it('fills in points scoring for rules saved before it existed', () => {
    const old = { criteria: { outstandingMinScore: 3.6, goodMinScore: 2.5, requiresImprovementMinScore: 1.5 }, aggregation: { domainMethod: 'LOWEST', overallMethod: 'LOWEST' }, evidence: { minimumCoveragePercent: 60 }, override: { manualReviewWhenInadequate: false } };
    const rules = normaliseRatingRules(old);
    expect(rules.criteria.outstandingMinScore).toBe(3.6);
    expect(rules.aggregation.domainMethod).toBe('LOWEST');
    expect(rules.override.manualReviewWhenInadequate).toBe(false);
    expect(rules.override.manualReviewWhenOverridden).toBe(true);
    expect(rules.scoring.outstandingAbovePercent).toBe(70);
  });
});
