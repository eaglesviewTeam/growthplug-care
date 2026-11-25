'use client';

import { useState } from 'react';
import type { ImportPreview } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** A dry run: exactly what the import would create or skip, row by row, with nothing written. */
export function PreviewPanel({ batch }: ImportStepProps) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      setPreview(await services.imports.preview(batch.id));
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack">
      <h2>Preview</h2>
      <p className="hint">See what an import would do before anyone approves it. Nothing is saved. An import only adds new records: it never changes or replaces anything that exists.</p>
      <div className="row-actions"><button type="button" className="btn" disabled={busy} onClick={run}>{busy ? 'Working it out…' : preview ? 'Preview again' : 'Preview what will happen'}</button></div>
      {preview ? (
        <div className="stack" aria-live="polite">
          <p><strong>{preview.willCreate}</strong> would be created and <strong>{preview.willSkip}</strong> skipped, out of {preview.totalRows} {preview.totalRows === 1 ? 'row' : 'rows'}.</p>
          {preview.newReferenceData.length ? (
            <div role="note">
              <strong>Also created along the way:</strong>
              <ul className="plain">{preview.newReferenceData.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          ) : null}
          <div className="table-scroll" tabIndex={0}>
            <table className="plain-table">
              <thead><tr><th scope="col">Row</th><th scope="col">What happens</th></tr></thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td>{row.rowNumber}</td>
                    <td>
                      <strong>{row.action === 'CREATE' ? 'Create' : 'Skip'}:</strong> {row.summary}
                      {row.notes.map((note) => <div key={note} className="hint">{note}</div>)}
                      {row.errors.length ? <ul className="plain error">{row.errors.map((message) => <li key={message}>{message}</li>)}</ul> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.truncated ? <p className="hint">Showing the first {preview.rows.length} rows. The counts above cover every row.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
