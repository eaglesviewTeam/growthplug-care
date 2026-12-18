'use client';

import { useState } from 'react';
import { PREPAREDNESS_CHECK_TYPE_LABELS, type PreparednessCheckSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { CHECK_OUTCOME_TONES, CHECK_STATE_OPTIONS, CHECK_TYPE_OPTIONS, DUE_STATE_TONES } from '../../constants/continuity';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { useCareHomeStore } from '../../store/care-home.store';
import { CheckFormPanel } from './CheckFormPanel';
import { DrillHistoryPanel } from './DrillHistoryPanel';
import { RecordCheckPanel } from './RecordCheckPanel';

/** The board of recurring drills and tests: what is overdue, what is coming up, and a way to record each result. */
export function ChecksTab({ reloadKey, onChanged }: { reloadKey: number; onChanged: () => void }) {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canEdit = usePermission('continuity:edit');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', state: '', checkType: '', mine: '', careHomeId: careHomeContext });
  const [recording, setRecording] = useState<PreparednessCheckSummary | null>(null);
  const [history, setHistory] = useState<PreparednessCheckSummary | null>(null);
  const [editing, setEditing] = useState<PreparednessCheckSummary | null>(null);
  const list = usePaginatedList<PreparednessCheckSummary>((request) => services.continuity.checks(request), { ...filters, reloadKey: String(reloadKey) });

  function changed() {
    list.reload();
    onChanged();
  }

  return (
    <div className="card flush">
      <ListToolbar
        values={filters}
        onChange={setFilters}
        searchPlaceholder="Search checks…"
        filters={[
          { key: 'state', label: 'dates', options: CHECK_STATE_OPTIONS },
          { key: 'checkType', label: 'kinds of check', options: CHECK_TYPE_OPTIONS },
        ]}
      >
        <Select aria-label="Whose checks" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
          <option value="">All checks I can see</option>
          <option value="true">Only mine to do</option>
        </Select>
      </ListToolbar>
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="No checks to show"
        emptyHint="Set up a fire drill, generator test and the other regular checks so they are never forgotten."
        columns={[
          { key: 'check', header: 'Check', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.careHomeName} · {PREPAREDNESS_CHECK_TYPE_LABELS[row.checkType]} · every {row.frequencyDays} days</div></> },
          { key: 'due', header: 'Next due', render: (row) => <><StatusFrom map={DUE_STATE_TONES} value={row.state} /><div className="cell-sub">{formatDate(row.nextDueAt)}</div></> },
          { key: 'last', header: 'Last done', render: (row) => (row.lastCompletedAt ? <>{formatDate(row.lastCompletedAt)}{row.lastOutcome ? <div><StatusFrom map={CHECK_OUTCOME_TONES} value={row.lastOutcome} /></div> : null}</> : <span className="muted">Not yet</span>) },
          { key: 'who', header: 'Carried out by', render: (row) => row.assigneeName ?? <span className="muted">The home manager</span> },
          {
            key: 'actions',
            header: '',
            render: (row) =>
              canEdit ? (
                <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <button type="button" className="btn small" onClick={() => setHistory(row)} aria-label={`See who took part in ${row.title}`}>Who took part</button>
                  <button type="button" className="btn small primary" onClick={() => setRecording(row)} aria-label={`Record a result for ${row.title}`}>Record result</button>
                  <button type="button" className="btn small" onClick={() => setEditing(row)} aria-label={`Change ${row.title}`}>Change</button>
                </div>
              ) : null,
          },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {recording ? <RecordCheckPanel check={recording} onClose={() => setRecording(null)} onRecorded={changed} /> : null}
      {history ? <DrillHistoryPanel check={history} onClose={() => setHistory(null)} /> : null}
      {editing ? <CheckFormPanel check={editing} onClose={() => setEditing(null)} onSaved={changed} /> : null}
    </div>
  );
}
