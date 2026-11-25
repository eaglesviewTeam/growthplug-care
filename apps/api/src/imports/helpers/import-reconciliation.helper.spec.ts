import { approvalBlock, canReject } from './import-approval.helper';
import { reconcile, signOffBlock } from './import-reconciliation.helper';

const base = { expectedTotal: 10, totalRows: 10, validRows: 8, invalidRows: 2, importedRows: 8, skippedRows: 2, imported: true };

describe('reconcile', () => {
  it('reconciles a complete import', () => {
    const result = reconcile(base);
    expect(result.accountedFor).toBe(true);
    expect(result.matchesExpected).toBe(true);
    expect(result.issues).toEqual([]);
    expect(signOffBlock(result)).toBeNull();
  });
  it('flags a client total that does not match the file', () => {
    const result = reconcile({ ...base, expectedTotal: 12 });
    expect(result.matchesExpected).toBe(false);
    expect(signOffBlock(result)).toContain('expected 12');
  });
  it('flags rows that went missing', () => {
    const result = reconcile({ ...base, importedRows: 7 });
    expect(result.accountedFor).toBe(false);
    expect(signOffBlock(result)).not.toBeNull();
  });
  it('does not ask for a total that was never given', () => expect(reconcile({ ...base, expectedTotal: null }).matchesExpected).toBeNull());
  it('blocks sign-off before the import', () => expect(signOffBlock(reconcile({ ...base, imported: false, importedRows: 0, skippedRows: 0 }))).toContain('imported or skipped'));
});

describe('approval rules', () => {
  it('stops people approving or signing off their own upload', () => {
    expect(approvalBlock('a', 'a', 'approve')).toContain('cannot approve');
    expect(approvalBlock('a', 'a', 'sign off')).toContain('cannot sign off');
    expect(approvalBlock('a', 'b', 'approve')).toBeNull();
  });
  it('allows rejecting until the records are in', () => {
    expect(canReject('STAGED')).toBe(true);
    expect(canReject('IMPORTED')).toBe(false);
    expect(canReject('REJECTED')).toBe(false);
  });
});
