'use client';

import { useState } from 'react';
import type { InspectionOutcomeView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, Paginator, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { RatingBadge } from '../compliance/CqcPerformanceCard';
import { RecordOutcomePanel } from './RecordOutcomePanel';

/** Published results of official inspections, kept next to the homes' own mock inspections. */
export function InspectionOutcomes({ careHomeId }: { careHomeId: string }) {
  const canRecord = usePermission('compliance:create');
  const canRemove = usePermission('compliance:edit');
  const [recording, setRecording] = useState(false);
  const [removing, setRemoving] = useState<InspectionOutcomeView | null>(null);
  const list = usePaginatedList<InspectionOutcomeView>((query) => services.cqc.outcomes(query), { careHomeId });

  async function remove() {
    if (!removing) return;
    try {
      await services.cqc.removeOutcome(removing.id);
      toast('Outcome removed.');
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="card flush">
      <div className="row between" style={{ padding: '1rem' }}>
        <h3 style={{ margin: 0 }}>Official inspection outcomes</h3>
        {canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record outcome</button> : null}
      </div>
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="No official outcomes recorded"
        emptyHint="Record the result when a CQC report is published."
        columns={[
          { key: 'home', header: 'Home', render: (row) => <><div className="cell-title">{row.careHomeName}</div><div className="cell-sub">{row.reference} · {row.inspectorBody}</div></> },
          { key: 'date', header: 'Inspected', render: (row) => formatDate(row.inspectedAt) },
          { key: 'rating', header: 'Overall', render: (row) => <RatingBadge rating={row.overallRating} /> },
          { key: 'report', header: 'Report', render: (row) => (row.reportUrl ? <a href={row.reportUrl} target="_blank" rel="noopener noreferrer" className="btn small">View report</a> : <span className="muted">No link</span>) },
          { key: 'remove', header: '', render: (row) => (canRemove ? <button type="button" className="btn small" onClick={() => setRemoving(row)}>Remove</button> : null) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {recording ? <RecordOutcomePanel onClose={() => setRecording(false)} onSaved={list.reload} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this outcome?" message="It will no longer show on the overview." confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </div>
  );
}
