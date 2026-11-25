import { FieldCollector, parseImportDate, readBoolean, readDate, readEmail, readEnum, readInteger, readList } from './import-field.helper';

describe('parseImportDate', () => {
  it('reads ISO and UK dates', () => {
    expect(parseImportDate('2026-03-31')?.toISOString()).toBe('2026-03-31T00:00:00.000Z');
    expect(parseImportDate('31/03/2026')?.toISOString()).toBe('2026-03-31T00:00:00.000Z');
    expect(parseImportDate('2026-03-31 14:30')?.toISOString()).toBe('2026-03-31T14:30:00.000Z');
    expect(parseImportDate('1/2/2026 09:05')?.toISOString()).toBe('2026-02-01T09:05:00.000Z');
  });
  it('rejects impossible dates and other text', () => {
    expect(parseImportDate('2026-02-30')).toBeNull();
    expect(parseImportDate('31/13/2026')).toBeNull();
    expect(parseImportDate('yesterday')).toBeNull();
    expect(parseImportDate('2026-03-31 25:00')).toBeNull();
  });
});

describe('field readers', () => {
  it('reads required and optional dates', () => {
    expect(readDate('', 'Date', true)).toEqual({ error: 'Date is required.' });
    expect(readDate('', 'Date', false)).toEqual({ value: null });
    expect(readDate('nope', 'Date', false)).toHaveProperty('error');
  });
  it('matches enums loosely but not arbitrary text', () => {
    expect(readEnum('in progress', ['IN_PROGRESS', 'OPEN'], 'Status')).toEqual({ value: 'IN_PROGRESS' });
    expect(readEnum('', ['OPEN'], 'Status', 'OPEN')).toEqual({ value: 'OPEN' });
    expect(readEnum('closed', ['OPEN'], 'Status')).toHaveProperty('error');
  });
  it('checks integers, booleans and emails', () => {
    expect(readInteger('4', 'n', { min: 1, max: 5 })).toEqual({ value: 4 });
    expect(readInteger('6', 'n', { max: 5 })).toHaveProperty('error');
    expect(readInteger('1.5', 'n')).toHaveProperty('error');
    expect(readBoolean('Yes', 'b')).toEqual({ value: true });
    expect(readBoolean('maybe', 'b')).toHaveProperty('error');
    expect(readEmail('Ade@Example.ORG', 'e', true)).toEqual({ value: 'ade@example.org' });
    expect(readEmail('ade', 'e', true)).toHaveProperty('error');
  });
  it('splits semicolon lists and collects errors', () => {
    expect(readList(' OAK; WIL ;;')).toEqual(['OAK', 'WIL']);
    const fields = new FieldCollector();
    expect(fields.take(readInteger('x', 'n'))).toBeUndefined();
    expect(fields.errors).toHaveLength(1);
  });
});
