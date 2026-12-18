'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { InspectionOutcomeView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusBadge, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { RatingBadge } from '../compliance/CqcPerformanceCard';
import { RecordOutcomePanel } from './RecordOutcomePanel';

const outcomePage = (id: string) => `/compliance/cqc/assessments/outcome/?id=${id}`;

/** Published results of official inspections, kept next to the homes' own mock inspections. */
export function InspectionOutcomes({ careHomeId }: { careHomeId: string }) {
  const canRecord = usePermission('compliance:create');
  const router = useRouter();
  const openId = useSearchParams().get('outcome');
  const [recording, setRecording] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const list = usePaginatedList<InspectionOutcomeView>((query) => services.cqc.outcomes(query), { ...filters, careHomeId, archived: showArchived ? 'true' : '' });

  // An older link from an action names the outcome: it has a page of its own now.
  useEffect(() => { if (openId) router.replace(outcomePage(openId)); }, [openId, router]);

  return (
    <div className="card flush">
      <div className="row between" style={{ padding: '1rem' }}>
        <h3 style={{ margin: 0 }}>Official inspection outcomes</h3>
        <label className="row small-text" style={{ gap: '.4rem' }}><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Show archived</label>
        {canRecord ? <button type="button" className="btn primary" onClick={() => setRecording(true)}>＋ Record outcome</button> : null}
      </div>
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by home, reference or inspector…" />
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyTitle="No official outcomes recorded"
        onRowClick={(row) => router.push(outcomePage(row.id))}
        emptyHint="Record the result when a CQC report is published."
        columns={[
          { key: 'home', header: 'Home', render: (row) => <><div className="cell-title">{row.careHomeName}{row.archivedAt ? <> <StatusBadge tone="n">Archived</StatusBadge></> : null}</div><div className="cell-sub">{row.reference} · {row.inspectorBody}</div></> },
          { key: 'date', header: 'Inspected', render: (row) => formatDate(row.inspectedAt) },
          { key: 'rating', header: 'Overall', render: (row) => <RatingBadge rating={row.overallRating} /> },
          { key: 'report', header: 'Report', render: (row) => (row.reportUrl ? <a href={row.reportUrl} target="_blank" rel="noopener noreferrer" className="btn small">View report</a> : <span className="muted">No link</span>) },
          { key: 'actions', header: 'Open actions', render: (row) => row.openActionCount },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {recording ? <RecordOutcomePanel onClose={() => setRecording(false)} onSaved={list.reload} /> : null}
    </div>
  );
}
