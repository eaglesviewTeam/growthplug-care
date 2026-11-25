import { deliveryState } from './delivery-state.helper';

const now = new Date('2026-06-10T15:00:00Z');

describe('deliveryState', () => {
  it('is overdue the day after the expected date', () => {
    expect(deliveryState({ status: 'SENT', expectedAt: new Date('2026-06-09T00:00:00Z') }, now)).toBe('OVERDUE');
    expect(deliveryState({ status: 'PARTIALLY_RECEIVED', expectedAt: new Date('2026-06-01T00:00:00Z') }, now)).toBe('OVERDUE');
  });
  it('is not overdue on the expected day, only due soon', () => {
    expect(deliveryState({ status: 'SENT', expectedAt: new Date('2026-06-10T23:00:00Z') }, now)).toBe('DUE_SOON');
    expect(deliveryState({ status: 'SENT', expectedAt: new Date('2026-06-12T00:00:00Z') }, now)).toBe('DUE_SOON');
    expect(deliveryState({ status: 'SENT', expectedAt: new Date('2026-06-13T00:00:00Z') }, now)).toBe('ON_TRACK');
  });
  it('does not track drafts, finished or cancelled orders', () => {
    expect(deliveryState({ status: 'DRAFT', expectedAt: new Date('2026-01-01T00:00:00Z') }, now)).toBe('ON_TRACK');
    expect(deliveryState({ status: 'RECEIVED', expectedAt: new Date('2026-01-01T00:00:00Z') }, now)).toBe('DONE');
    expect(deliveryState({ status: 'CANCELLED', expectedAt: null }, now)).toBe('DONE');
  });
});
