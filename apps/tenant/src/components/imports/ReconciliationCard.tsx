import type { ImportReconciliation } from '@growthplug-care/shared-types';

/** The totals side by side, in words, so a sign-off can be checked at a glance. */
export function ReconciliationCard({ reconciliation }: { reconciliation: ImportReconciliation }) {
  const rows: Array<[string, string | number]> = [
    ['Records in the file', reconciliation.totalRows],
    ['The client expected', reconciliation.expectedTotal ?? 'Not given'],
    ['Imported', reconciliation.importedRows],
    ['Left out because of problems', reconciliation.skippedRows],
  ];
  return (
    <div className="stack">
      <table className="plain-table">
        <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
      </table>
      {reconciliation.issues.length ? <ul className="plain error" role="alert">{reconciliation.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : <p className="hint">Every record in the file is accounted for.</p>}
    </div>
  );
}
