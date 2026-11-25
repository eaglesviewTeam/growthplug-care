import { budgetStatus, percentUsed, toFigures, variancePence } from './budget-variance.helper';

describe('budget variance and status', () => {
  it('is on track below 90%, a watch from 90% to 100%, and over beyond it', () => {
    expect(budgetStatus(100_000, 89_999)).toBe('ON_TRACK');
    expect(budgetStatus(100_000, 90_000)).toBe('WATCH');
    expect(budgetStatus(100_000, 100_000)).toBe('WATCH');
    expect(budgetStatus(100_000, 100_001)).toBe('OVER');
  });

  it('treats any spend against no budget as over', () => {
    expect(budgetStatus(0, 1)).toBe('OVER');
    expect(budgetStatus(0, 0)).toBe('ON_TRACK');
  });

  it('reports a negative variance when overspent', () => {
    expect(variancePence(100_000, 120_000)).toBe(-20_000);
    expect(variancePence(100_000, 40_000)).toBe(60_000);
  });

  it('measures the share used to one decimal place', () => {
    expect(percentUsed(30_000, 10_000)).toBe(33.3);
    expect(percentUsed(0, 500)).toBeNull();
  });

  it('builds the figures with a forecast status', () => {
    const figures = toFigures(100_000, 50_000, 130_000);
    expect(figures).toMatchObject({ budget: 1000, actual: 500, variance: 500, percentUsed: 50, status: 'ON_TRACK', forecast: 1300, forecastStatus: 'OVER' });
    expect(toFigures(100_000, 50_000, null).forecastStatus).toBeNull();
  });
});
