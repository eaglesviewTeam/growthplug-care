import { diffChanges } from './change-diff.helper';

describe('diffChanges', () => {
  const labels = { title: 'Title', dueDate: 'Due date', trainingStaffIds: 'Training' };

  it('lists only the fields that were sent and differ', () => {
    const changes = diffChanges({ title: 'Old', dueDate: new Date('2026-01-01') }, { title: 'New', dueDate: new Date('2026-01-01') }, labels);
    expect(changes).toEqual([{ field: 'Title', from: 'Old', to: 'New' }]);
  });

  it('ignores fields the edit did not send', () => {
    expect(diffChanges({ title: 'Old' }, {}, labels)).toEqual([]);
  });

  it('treats empty values as nothing and joins lists', () => {
    expect(diffChanges({ title: '', trainingStaffIds: [] }, { title: 'Set', trainingStaffIds: ['a', 'b'] }, labels)).toEqual([
      { field: 'Title', from: null, to: 'Set' },
      { field: 'Training', from: null, to: 'a, b' },
    ]);
  });
});
