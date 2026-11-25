import { SLIPPAGE_WEIGHTS } from '../constants/insight.constants';
import { predictSlippage } from './slippage-prediction.helper';

describe('predictSlippage', () => {
  it('has weights that add up to one', () => {
    expect(Object.values(SLIPPAGE_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
  it('is low for owned work that is on plan and far from due', () => {
    const result = predictSlippage({ daysToDue: 40, elapsedFraction: 0.2, progressFraction: 0.3, hasOwner: true, ownerOpenItems: 1, priority: 'LOW' });
    expect(result.severity).toBeNull();
    expect(result.reasons).toEqual([]);
  });
  it('is high for overdue, unowned, no-progress critical work and says why', () => {
    const result = predictSlippage({ daysToDue: -3, elapsedFraction: 1, progressFraction: 0, hasOwner: false, ownerOpenItems: 0, priority: 'CRITICAL' });
    expect(result.probability).toBeGreaterThanOrEqual(0.8);
    expect(result.severity).toBe('CRITICAL');
    expect(result.reasons).toEqual(expect.arrayContaining(['already past its due date', 'nobody owns it yet']));
  });
  it('notes an overloaded owner', () => {
    const result = predictSlippage({ daysToDue: 5, elapsedFraction: 0.9, progressFraction: 0.2, hasOwner: true, ownerOpenItems: 9, priority: 'HIGH' });
    expect(result.reasons.join(' ')).toContain('9 open items');
  });
});
