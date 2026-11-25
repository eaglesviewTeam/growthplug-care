import { canApproveTotal, formatPounds, fromPence, lineTotalPence, requiredApproverTier, sumLinesPence, toPence } from './procurement.types';

describe('money in pence', () => {
  it('converts pounds to whole pence without float drift', () => {
    expect(toPence(1.1)).toBe(110);
    expect(toPence('19.99')).toBe(1999);
    expect(toPence(0.07)).toBe(7);
    expect(toPence(undefined)).toBe(0);
    expect(fromPence(1999)).toBe(19.99);
  });

  it('multiplies fractional quantities by the unit price', () => {
    expect(lineTotalPence(3, 2.5)).toBe(750);
    expect(lineTotalPence(2.5, 1.99)).toBe(498);
    expect(lineTotalPence(0.333, 3)).toBe(100);
  });

  it('adds lines in pence', () => {
    expect(sumLinesPence([{ quantity: 3, unitPrice: 0.1 }, { quantity: 1, unitPrice: 0.2 }])).toBe(50);
    expect(sumLinesPence([])).toBe(0);
  });

  it('formats pounds', () => expect(formatPounds(1234.5)).toBe('£1,234.50'));
});

describe('approval limits', () => {
  it('sets the lowest level of approver by total', () => {
    expect(requiredApproverTier(50_000)).toBe('HOME');
    expect(requiredApproverTier(50_001)).toBe('REGION');
    expect(requiredApproverTier(500_000)).toBe('REGION');
    expect(requiredApproverTier(500_001)).toBe('ORGANISATION');
  });

  it('lets a higher tier approve what a lower tier may', () => {
    expect(canApproveTotal('HOME', 50_000)).toBe(true);
    expect(canApproveTotal('HOME', 50_001)).toBe(false);
    expect(canApproveTotal('REGION', 500_000)).toBe(true);
    expect(canApproveTotal('REGION', 500_001)).toBe(false);
    expect(canApproveTotal('ORGANISATION', 9_000_000)).toBe(true);
  });

  it('never lets someone with no approval scope approve', () => expect(canApproveTotal(null, 1)).toBe(false));
});
