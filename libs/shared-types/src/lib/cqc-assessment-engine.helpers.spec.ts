import { DEFAULT_CQC_RATING_RULES } from './cqc-assessment.types';
import type { CqcDomain, CqcRating } from './enums.types';
import { emptyConcerns, rateAssessment, type EngineItem } from './cqc-assessment-engine.helpers';

const item = (domain: CqcDomain, rating: CqcRating | null, evidenceCount = 1, insufficientEvidence = false): EngineItem => ({ domain, rating, evidenceCount, insufficientEvidence });
const run = (items: EngineItem[], concerns = emptyConcerns(), rules = DEFAULT_CQC_RATING_RULES, domains: CqcDomain[] = ['SAFE', 'CARING']) =>
  rateAssessment({ domains, items, concerns, rules, methodology: { version: 3, name: 'Default' } });
const safe = (result: ReturnType<typeof run>) => result.domains.find((entry) => entry.domain === 'SAFE');

describe('rateAssessment', () => {
  it('rates a domain from the average of its responses, with a reason', () => {
    const result = run([item('SAFE', 'GOOD'), item('SAFE', 'OUTSTANDING'), item('SAFE', 'GOOD')]);
    expect(safe(result)).toMatchObject({ status: 'RATED', rating: 'GOOD', score: 3.33 });
    expect(safe(result)?.explanation.join(' ')).toContain('average');
  });

  it('can rate by the weakest response instead', () => {
    const rules = { ...DEFAULT_CQC_RATING_RULES, aggregation: { ...DEFAULT_CQC_RATING_RULES.aggregation, domainMethod: 'LOWEST' as const } };
    expect(safe(run([item('SAFE', 'OUTSTANDING'), item('SAFE', 'REQUIRES_IMPROVEMENT')], emptyConcerns(), rules))?.rating).toBe('REQUIRES_IMPROVEMENT');
  });

  it('gives no rating when there is not enough evidence, instead of forcing one', () => {
    const result = run([item('SAFE', 'GOOD', 0), item('SAFE', 'GOOD', 0), item('SAFE', 'GOOD', 1)]);
    expect(safe(result)).toMatchObject({ status: 'INSUFFICIENT_EVIDENCE', rating: null, evidenceCoveragePercent: 33 });
    expect(result.requiresManualReview).toBe(true);
  });

  it('can hold a rating at Good instead of withholding it when evidence is thin', () => {
    const rules = { ...DEFAULT_CQC_RATING_RULES, evidence: { minimumCoveragePercent: 60, belowMinimum: 'CAP_AT_GOOD' as const } };
    expect(safe(run([item('SAFE', 'OUTSTANDING', 0), item('SAFE', 'OUTSTANDING', 0)], emptyConcerns(), rules))).toMatchObject({ status: 'RATED', rating: 'GOOD' });
  });

  it('does not count a response marked as insufficient evidence', () => {
    const result = run([item('SAFE', 'GOOD'), item('SAFE', 'INADEQUATE', 1, true)]);
    expect(safe(result)).toMatchObject({ itemsTotal: 2, itemsRated: 1, rating: 'GOOD' });
  });

  it('caps a domain when there is a serious concern', () => {
    const concerns = { ...emptyConcerns(), SAFE: { critical: 1, high: 0 } };
    const result = run([item('SAFE', 'OUTSTANDING'), item('SAFE', 'OUTSTANDING')], concerns);
    expect(safe(result)?.rating).toBe('INADEQUATE');
    expect(result.requiresManualReview).toBe(true);
    expect(safe(result)?.explanation.join(' ')).toContain('critical concern');
  });

  it('takes the lowest domain as the overall rating by default, and says so', () => {
    const result = run([item('SAFE', 'OUTSTANDING'), item('CARING', 'REQUIRES_IMPROVEMENT')]);
    expect(result.overall).toMatchObject({ status: 'RATED', rating: 'REQUIRES_IMPROVEMENT' });
    expect(result.overall.explanation.join(' ')).toContain('lowest');
  });

  it('is partial when a domain is not assessed, and not assessed when nothing is', () => {
    expect(run([item('SAFE', 'GOOD')]).overall.status).toBe('PARTIAL');
    expect(run([]).overall).toMatchObject({ status: 'NOT_ASSESSED', rating: null });
  });

  it('records the methodology version used', () => {
    expect(run([item('SAFE', 'GOOD')])).toMatchObject({ methodologyVersion: 3, methodologyName: 'Default' });
  });
});
