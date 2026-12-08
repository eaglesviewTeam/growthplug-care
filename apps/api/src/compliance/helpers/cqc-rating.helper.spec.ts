import { computeCqcPerformance, type CqcRatingInput } from './cqc-rating.helper';

const record = (status: string, cqcDomains: CqcRatingInput['cqcDomains'] = ['SAFE'], riskLevel = 'MEDIUM'): CqcRatingInput => ({ status, cqcDomains, riskLevel });
const safe = (inputs: CqcRatingInput[]) => computeCqcPerformance(inputs).domains.find((entry) => entry.domain === 'SAFE');

describe('computeCqcPerformance', () => {
  it('leaves every domain unrated when nothing is mapped', () => {
    const result = computeCqcPerformance([]);
    expect(result.overall).toBeNull();
    expect(result.domains.every((entry) => entry.rating === null)).toBe(true);
  });

  it('does not rate a domain where nothing has been assessed', () => {
    expect(safe([record('NOT_ASSESSED'), record('UNDER_REVIEW')])?.rating).toBeNull();
  });

  it('rates by the share of applicable requirements that are compliant', () => {
    expect(safe(Array.from({ length: 20 }, () => record('COMPLIANT')))?.rating).toBe('OUTSTANDING');
    expect(safe([...Array(4).fill(0).map(() => record('COMPLIANT')), record('PARTIALLY_COMPLIANT')])?.rating).toBe('GOOD');
    expect(safe([record('COMPLIANT'), record('COMPLIANT'), record('COMPLIANT'), record('PARTIALLY_COMPLIANT'), record('PARTIALLY_COMPLIANT')])?.rating).toBe('REQUIRES_IMPROVEMENT');
    expect(safe([record('COMPLIANT'), record('NON_COMPLIANT'), record('NON_COMPLIANT')])?.rating).toBe('INADEQUATE');
  });

  it('ignores requirements that do not apply', () => {
    expect(safe([record('COMPLIANT'), record('NOT_APPLICABLE')])).toMatchObject({ applicable: 1, rating: 'OUTSTANDING' });
  });

  it('caps the rating when a critical requirement fails', () => {
    const inputs = [...Array(30).fill(0).map(() => record('COMPLIANT')), record('NON_COMPLIANT', ['SAFE'], 'CRITICAL')];
    expect(safe(inputs)?.rating).toBe('INADEQUATE');
  });

  it('keeps Outstanding only when everything that applies is compliant', () => {
    expect(safe([...Array(19).fill(0).map(() => record('COMPLIANT')), record('NOT_ASSESSED')])?.rating).toBe('GOOD');
  });

  it('counts a requirement in every domain it is mapped to, and takes the lowest domain as overall', () => {
    const result = computeCqcPerformance([record('COMPLIANT', ['SAFE', 'WELL_LED']), record('NON_COMPLIANT', ['WELL_LED'])]);
    expect(result.domains.find((entry) => entry.domain === 'SAFE')?.rating).toBe('OUTSTANDING');
    expect(result.domains.find((entry) => entry.domain === 'WELL_LED')?.rating).toBe('INADEQUATE');
    expect(result.overall).toBe('INADEQUATE');
  });
});
