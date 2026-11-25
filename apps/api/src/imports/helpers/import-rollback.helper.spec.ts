import { addReason, editedSince, rollbackBatchBlock, rollbackWindowEnd, toBlockers, retiredEmail, retiredValue, type RollbackBatchState } from './import-rollback.helper';

const importedAt = new Date('2026-06-01T10:00:00Z');
const batch = (overrides: Partial<RollbackBatchState> = {}): RollbackBatchState => ({ status: 'IMPORTED', importedAt, uploadedById: 'uploader', importedById: 'importer', ...overrides });
const withinWindow = new Date('2026-06-05T10:00:00Z');

describe('who may roll an import back, and when', () => {
  it('allows a different person inside the seven days', () => {
    expect(rollbackBatchBlock(batch(), 'colleague', withinWindow)).toBeNull();
    expect(rollbackWindowEnd(importedAt).toISOString()).toBe('2026-06-08T10:00:00.000Z');
  });
  it('refuses after the window', () => expect(rollbackBatchBlock(batch(), 'colleague', new Date('2026-06-08T10:00:01Z'))).toMatch(/7 days/));
  it('refuses the uploader and the person who ran the import', () => {
    expect(rollbackBatchBlock(batch(), 'uploader', withinWindow)).toMatch(/uploaded/);
    expect(rollbackBatchBlock(batch(), 'importer', withinWindow)).toMatch(/ran the import/);
  });
  it('refuses files that are not imported', () => {
    expect(rollbackBatchBlock(batch({ status: 'APPROVED', importedAt: null }), 'colleague', withinWindow)).toMatch(/imported/);
    expect(rollbackBatchBlock(batch({ status: 'REJECTED' }), 'colleague', withinWindow)).toMatch(/imported/);
  });
});

describe('records that changed after the import', () => {
  it('counts an update after the import time as an edit, and nothing before it', () => {
    expect(editedSince({ updatedAt: new Date('2026-06-01T09:59:59Z') }, importedAt)).toBe(false);
    expect(editedSince({ updatedAt: importedAt }, importedAt)).toBe(false);
    expect(editedSince({ updatedAt: new Date('2026-06-01T10:00:01Z') }, importedAt)).toBe(true);
  });
  it('writes one line per reason using the record\'s own words', () => {
    const reasons = new Map<string, string[]>();
    addReason(reasons, 'a', '3 residents are now attached to this home.');
    addReason(reasons, 'a', '3 residents are now attached to this home.');
    addReason(reasons, 'b', 'It has been edited since it was imported.');
    expect(toBlockers(new Map([['a', 'Oakfield House (OAK)']]), reasons)).toEqual([
      { record: 'Oakfield House (OAK)', reason: '3 residents are now attached to this home.' },
      { record: 'b', reason: 'It has been edited since it was imported.' },
    ]);
  });
  it('frees codes and emails so the file can be imported again', () => {
    expect(retiredValue('OAK', '12345678-aaaa')).toBe('OAK~rolled-back-12345678');
    expect(retiredEmail('12345678-aaaa')).toBe('rolled-back-12345678@removed.invalid');
  });
});
