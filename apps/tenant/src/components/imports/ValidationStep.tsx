'use client';

import { useState } from 'react';
import type { ImportRowView } from '@growthplug-care/shared-types';
import { DataTable, Paginator, SelectField, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { ROW_STATUS_OPTIONS } from '../../constants/imports';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { downloadImportExceptions } from '../../lib/import-download';
import { messageOf } from '../../lib/validation';

/** Step 3: how many records are ready, and exactly what is wrong with the rest. */
export function ValidationStep({ batch, onChanged }: ImportStepProps) {
  const [view, setView] = useState('INVALID');
  const [busy, setBusy] = useState(false);
  const list = usePaginatedList<ImportRowView>((query) => services.imports.rows(batch.id, query), { status: view });
  const headers = batch.sourceColumns.slice(0, 3);

  async function stage() {
    setBusy(true);
    try {
      onChanged(await services.imports.stage(batch.id));
      toast('Sent for approval.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack">
      <h2>Check the results</h2>
      <div className="grid kpis">
        <div className="kpi"><div className="label">Records in the file</div><div className="value">{batch.totalRows}</div></div>
        <div className="kpi"><div className="label">Ready to import</div><div className="value">{batch.validRows}</div></div>
        <div className="kpi"><div className="label">Have problems</div><div className="value">{batch.invalidRows}</div><div className="detail">{batch.invalidRows ? 'These will be left out' : 'None'}</div></div>
      </div>
      {batch.invalidRows ? (
        <p className="hint">Records with problems are left out of the import. Download the list, fix it in your spreadsheet and upload the corrected rows as a new file, or go ahead without them.</p>
      ) : null}
      <SelectField label="Show" value={view} onChange={setView} options={ROW_STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} />
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="Nothing to show here"
        columns={[
          { key: 'row', header: 'Row', render: (row) => row.rowNumber },
          { key: 'data', header: 'What the file says', render: (row) => <span className="cell-sub">{headers.map((header) => row.raw[header]).filter(Boolean).join(' · ') || '—'}</span> },
          { key: 'problems', header: 'Problems', render: (row) => (row.errors.length ? <ul className="plain">{row.errors.map((message) => <li key={message}>{message}</li>)}</ul> : <span className="muted">None</span>) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      <div className="row-actions">
        {batch.invalidRows ? <button type="button" className="btn" onClick={() => downloadImportExceptions(batch.id).catch((failure) => toast(messageOf(failure), 'error'))}>Download problems (CSV)</button> : null}
        {batch.permissions.canStage ? <button type="button" className="btn primary" disabled={busy} onClick={stage}>{busy ? 'Sending…' : `Send ${batch.validRows} records for approval`}</button> : null}
      </div>
    </div>
  );
}
