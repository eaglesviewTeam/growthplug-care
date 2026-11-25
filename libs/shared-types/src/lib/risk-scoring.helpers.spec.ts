import {
  DEFAULT_RISK_SCORING_MODEL as model,
  bandScoreRange,
  inherentRiskScore,
  nextRiskReviewDate,
  residualGridPosition,
  residualRiskScore,
  residualScoresForCell,
  riskBandFor,
  validateRiskRating,
  validateRiskScoringModel,
} from './risk-scoring.helpers';
import { REVIEW_DAYS_BY_BAND } from './risk.types';

describe('risk scoring', () => {
  it('multiplies likelihood by impact', () => expect(inherentRiskScore(4, 5)).toBe(20));

  it('keeps the inherent score when there are no controls', () => expect(residualRiskScore(12, 'NONE', model)).toBe(12));

  it('takes a share off for each control rating and never drops below 1', () => {
    expect(residualRiskScore(12, 'WEAK', model)).toBe(9);
    expect(residualRiskScore(12, 'PARTIAL', model)).toBe(6);
    expect(residualRiskScore(12, 'STRONG', model)).toBe(3);
    expect(residualRiskScore(1, 'STRONG', model)).toBe(1);
  });

  it('finds the band on and either side of each limit', () => {
    const { bandThresholds: limits } = model;
    expect([1, 4, 5, 9, 10, 16, 17, 25].map((score) => riskBandFor(score, limits))).toEqual(['LOW', 'LOW', 'MEDIUM', 'MEDIUM', 'HIGH', 'HIGH', 'CRITICAL', 'CRITICAL']);
  });

  it('gives each band an inclusive score range that tiles the matrix', () => {
    expect(bandScoreRange('LOW', model)).toEqual({ min: 1, max: 4 });
    expect(bandScoreRange('MEDIUM', model)).toEqual({ min: 5, max: 9 });
    expect(bandScoreRange('HIGH', model)).toEqual({ min: 10, max: 16 });
    expect(bandScoreRange('CRITICAL', model)).toEqual({ min: 17, max: 25 });
  });

  it('checks a rating against the size of the matrix', () => {
    expect(validateRiskRating(model, 5, 5)).toBeNull();
    expect(validateRiskRating(model, 0, 3)).toMatch(/Likelihood/);
    expect(validateRiskRating(model, 3, 6)).toMatch(/Impact/);
    expect(validateRiskRating(model, 2.5, 3)).toMatch(/Likelihood/);
  });

  it('places a residual score by lowering the likelihood and keeping the impact', () => {
    expect(residualGridPosition(4, 8, model)).toEqual({ likelihood: 2, impact: 4 });
    expect(residualGridPosition(5, 1, model)).toEqual({ likelihood: 1, impact: 5 });
    expect(residualGridPosition(2, 25, model).likelihood).toBe(5);
    expect(residualScoresForCell(2, 4, model)).toEqual([6, 7, 8, 9]);
  });

  it('adds the band interval, or the days the reviewer picked, to a UTC date', () => {
    const from = new Date('2026-03-10T15:30:00.000Z');
    expect(nextRiskReviewDate(from, 'CRITICAL', REVIEW_DAYS_BY_BAND).toISOString()).toBe('2026-04-09T00:00:00.000Z');
    expect(nextRiskReviewDate(from, 'LOW', REVIEW_DAYS_BY_BAND).toISOString().slice(0, 10)).toBe('2027-03-10');
    expect(nextRiskReviewDate(from, 'HIGH', REVIEW_DAYS_BY_BAND, 14).toISOString().slice(0, 10)).toBe('2026-03-24');
  });
});

describe('validateRiskScoringModel', () => {
  const copy = () => JSON.parse(JSON.stringify(model)) as typeof model;

  it('accepts the default and a smaller matrix', () => {
    expect(validateRiskScoringModel(model)).toBeNull();
    expect(validateRiskScoringModel({ ...copy(), likelihoodLabels: ['Low', 'Medium', 'High'], impactLabels: ['Low', 'Medium', 'High'], bandThresholds: { low: 2, medium: 4, high: 6 } })).toBeNull();
  });

  it('rejects a matrix that is too small or too large', () => {
    expect(validateRiskScoringModel({ ...copy(), likelihoodLabels: ['A', 'B'] })).toMatch(/between 3 and 7/);
    expect(validateRiskScoringModel({ ...copy(), impactLabels: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] })).toMatch(/between 3 and 7/);
  });

  it('rejects band limits that do not rise or leave no critical band', () => {
    expect(validateRiskScoringModel({ ...copy(), bandThresholds: { low: 9, medium: 9, high: 16 } })).toMatch(/rise/);
    expect(validateRiskScoringModel({ ...copy(), bandThresholds: { low: 4, medium: 9, high: 25 } })).toMatch(/critical/);
    expect(validateRiskScoringModel({ ...copy(), bandThresholds: { low: 0, medium: 9, high: 16 } })).toMatch(/at least 1/);
  });

  it('rejects duplicate names and unreasonable control reductions', () => {
    expect(validateRiskScoringModel({ ...copy(), impactLabels: ['Minor', 'minor', 'C', 'D', 'E'] })).toMatch(/different/);
    expect(validateRiskScoringModel({ ...copy(), controlReductions: { NONE: 0, WEAK: 0.5, PARTIAL: 0.25, STRONG: 0.75 } })).toMatch(/Stronger/);
    expect(validateRiskScoringModel({ ...copy(), controlReductions: { NONE: 0, WEAK: 0.25, PARTIAL: 0.5, STRONG: 1 } })).toMatch(/between 0 and 1/);
    expect(validateRiskScoringModel({ ...copy(), controlReductions: { NONE: 0.1, WEAK: 0.25, PARTIAL: 0.5, STRONG: 0.75 } })).toMatch(/No controls/);
  });
});
