'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CONTINUITY_PLAN_TYPE_LABELS, type ContinuityPlanSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { DUE_STATE_TONES, PLAN_FOCUS_OPTIONS, PLAN_STATUS_OPTIONS, PLAN_STATUS_TONES, PLAN_TYPE_OPTIONS } from '../../constants/continuity';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';

/** Every plan the person can see, with the ones that need testing or reviewing easy to pick out. */
export function PlansTab({ reloadKey }: { reloadKey: number }) {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', type: '', focus: '', careHomeId: careHomeContext });
  const query = { ...filters, testDue: filters['focus'] === 'testDue' ? 'true' : '', reviewDue: filters['focus'] === 'reviewDue' ? 'true' : '' };
  const list = usePaginatedList<ContinuityPlanSummary>((request) => services.continuity.plans(request), { ...query, reloadKey: String(reloadKey) });

  return (
    <div className="card flush">
      <ListToolbar
        values={filters}
        onChange={setFilters}
        searchPlaceholder="Search plans…"
        filters={[
          { key: 'status', label: 'states', options: PLAN_STATUS_OPTIONS },
          { key: 'type', label: 'kinds of plan', options: PLAN_TYPE_OPTIONS },
          { key: 'focus', label: 'what needs doing', options: PLAN_FOCUS_OPTIONS },
        ]}
      />
      {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={(row) => router.push(`/continuity/detail/?id=${row.id}`)}
        emptyTitle="No plans to show"
        emptyHint="Write a plan for each emergency you need to be ready for."
        columns={[
          { key: 'plan', header: 'Plan', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName ?? 'Every home'} · {CONTINUITY_PLAN_TYPE_LABELS[row.type]}</div></> },
          { key: 'version', header: 'Version', render: (row) => `v${row.versionNumber}` },
          { key: 'owner', header: 'Looked after by', render: (row) => row.ownerName },
          { key: 'status', header: 'State', render: (row) => <StatusFrom map={PLAN_STATUS_TONES} value={row.status} /> },
          { key: 'test', header: 'Testing', render: (row) => (row.status === 'ACTIVE' ? <><StatusFrom map={DUE_STATE_TONES} value={row.testState} /><div className="cell-sub">{row.lastTestedAt ? `Last ${formatDate(row.lastTestedAt)}` : 'Not tested yet'}</div></> : <span className="muted">–</span>) },
          { key: 'review', header: 'Review', render: (row) => (row.status === 'ACTIVE' ? <><StatusFrom map={DUE_STATE_TONES} value={row.reviewState} /><div className="cell-sub">{formatDate(row.reviewDate)}</div></> : <span className="muted">–</span>) },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}
