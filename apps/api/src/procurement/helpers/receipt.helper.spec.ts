import { applyReceipt, receivedPercent } from './receipt.helper';

const lines = [
  { id: 'a', description: 'Gloves', quantity: 10, receivedQuantity: 0 },
  { id: 'b', description: 'Aprons', quantity: 5, receivedQuantity: 2 },
];

describe('applyReceipt', () => {
  it('records a part delivery and leaves the order partly received', () => {
    const result = applyReceipt(lines, [{ lineId: 'a', quantity: 4 }]);
    expect(result.ok).toBe(true);
    expect(result.applied?.status).toBe('PARTIALLY_RECEIVED');
    expect(result.applied?.lines).toEqual([{ id: 'a', receivedQuantity: 4 }, { id: 'b', receivedQuantity: 2 }]);
    expect(result.applied?.hasDiscrepancy).toBe(false);
  });

  it('completes the order when everything has arrived', () => {
    const result = applyReceipt(lines, [{ lineId: 'a', quantity: 10 }, { lineId: 'b', quantity: 3 }]);
    expect(result.applied?.status).toBe('RECEIVED');
  });

  it('blocks receiving more than was ordered', () => {
    const result = applyReceipt(lines, [{ lineId: 'b', quantity: 4 }]);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain('only 3 still to arrive');
  });

  it('blocks a line that is not on the order and a line listed twice', () => {
    expect(applyReceipt(lines, [{ lineId: 'zzz', quantity: 1 }]).ok).toBe(false);
    expect(applyReceipt(lines, [{ lineId: 'a', quantity: 1 }, { lineId: 'a', quantity: 1 }]).ok).toBe(false);
  });

  it('needs at least one quantity', () => {
    expect(applyReceipt(lines, [{ lineId: 'a', quantity: 0 }]).ok).toBe(false);
    expect(applyReceipt(lines, []).ok).toBe(false);
  });

  it('flags a discrepancy when a line has an issue, even at zero quantity', () => {
    const damaged = applyReceipt(lines, [{ lineId: 'a', quantity: 3, issue: 'Two boxes crushed' }]);
    expect(damaged.applied?.hasDiscrepancy).toBe(true);
    const missing = applyReceipt(lines, [{ lineId: 'a', quantity: 0, issue: 'Not on the van' }]);
    expect(missing.ok).toBe(true);
    expect(missing.applied?.hasDiscrepancy).toBe(true);
  });

  it('closes a short delivery as received and flags it', () => {
    const result = applyReceipt(lines, [{ lineId: 'a', quantity: 8 }], true);
    expect(result.applied?.status).toBe('RECEIVED');
    expect(result.applied?.hasDiscrepancy).toBe(true);
  });

  it('copes with fractional quantities', () => {
    const fractional = [{ id: 'c', description: 'Rice (kg)', quantity: 2.5, receivedQuantity: 1.2 }];
    expect(applyReceipt(fractional, [{ lineId: 'c', quantity: 1.3 }]).applied?.status).toBe('RECEIVED');
    expect(applyReceipt(fractional, [{ lineId: 'c', quantity: 1.4 }]).ok).toBe(false);
  });
});

describe('receivedPercent', () => {
  it('weights lines by value', () => {
    expect(receivedPercent([{ quantity: 10, receivedQuantity: 10, unitPricePence: 100 }, { quantity: 1, receivedQuantity: 0, unitPricePence: 9000 }])).toBe(10);
  });
  it('falls back to quantity when nothing has a price', () => {
    expect(receivedPercent([{ quantity: 4, receivedQuantity: 1, unitPricePence: 0 }])).toBe(25);
    expect(receivedPercent([])).toBe(0);
  });
});
