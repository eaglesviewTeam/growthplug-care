import type { ImportReconciliation } from '@growthplug-care/shared-types';

export interface ReconciliationInput {
  expectedTotal: number | null;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows: number;
  skippedRows: number;
  imported: boolean;
}

/**
 * Checks that every row in the file is accounted for and, when the client gave a total, that it matches.
 * The expected total is what the client believes they sent, so it is compared with the rows in the file.
 */
export function reconcile(input: ReconciliationInput): ImportReconciliation {
  const issues: string[] = [];
  const matchesExpected = input.expectedTotal === null ? null : input.expectedTotal === input.totalRows;
  if (matchesExpected === false) issues.push(`The client expected ${input.expectedTotal} records but the file has ${input.totalRows}.`);
  if (input.validRows + input.invalidRows !== input.totalRows) issues.push('The file has not been checked yet, so the counts do not add up.');
  if (input.imported) {
    if (input.importedRows !== input.validRows) issues.push(`${input.validRows} valid rows were expected to be imported but ${input.importedRows} were.`);
    if (input.skippedRows !== input.invalidRows) issues.push(`${input.invalidRows} rows with errors should have been skipped but ${input.skippedRows} were.`);
  }
  const accountedFor = input.imported && input.importedRows + input.skippedRows === input.totalRows;
  if (input.imported && !accountedFor) issues.push('Imported plus skipped rows do not add up to the rows in the file.');
  return {
    expectedTotal: input.expectedTotal,
    totalRows: input.totalRows,
    validRows: input.validRows,
    invalidRows: input.invalidRows,
    importedRows: input.importedRows,
    skippedRows: input.skippedRows,
    matchesExpected,
    accountedFor,
    issues,
  };
}

/** Sign-off needs the import to be complete and every figure to agree. Null when it can go ahead. */
export function signOffBlock(reconciliation: ImportReconciliation): string | null {
  if (!reconciliation.accountedFor) return 'Every row must be imported or skipped before sign-off.';
  if (reconciliation.issues.length) return `The totals do not reconcile: ${reconciliation.issues.join(' ')}`;
  return null;
}
