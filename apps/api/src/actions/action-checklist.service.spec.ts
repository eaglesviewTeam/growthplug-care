import { checklistLabels } from './action-checklist.service';

describe('checklistLabels', () => {
  it('makes one tickable line per step and strips bullets and numbers', () => {
    expect(checklistLabels('1. Fix the rail\n- Retrain staff\n* Re-audit\n\n  ')).toEqual(['Fix the rail', 'Retrain staff', 'Re-audit']);
  });

  it('gives nothing for empty text', () => {
    expect(checklistLabels(null)).toEqual([]);
    expect(checklistLabels('')).toEqual([]);
  });
});
