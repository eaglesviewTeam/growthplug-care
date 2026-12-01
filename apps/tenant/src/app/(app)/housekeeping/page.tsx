'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import type { CleaningCheckSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { HousekeepingStatsTiles } from '../../../components/housekeeping/HousekeepingStatsTiles';
import { HousekeepingTabs } from '../../../components/housekeeping/HousekeepingTabs';
import { SpotCheckPanel } from '../../../components/housekeeping/SpotCheckPanel';
import { CHECK_RESULT_TONES, CHECK_STATE_TONES, CHECK_VIEW_OPTIONS, CHECK_VIEW_QUERIES } from '../../../constants/housekeeping';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function ChecksView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('housekeeping:view');
  const canStart = usePermission('housekeeping:create');
  const [view, setView] = useState(params.get('view') ?? '');
  const [search, setSearch] = useState('');
  const [spotCheck, setSpotCheck] = useState(false);
  const filters = useMemo(() => ({ search, careHomeId: careHomeContext, ...CHECK_VIEW_QUERIES[view] }), [search, careHomeContext, view]);
  const list = usePaginatedList<CleaningCheckSummary>((query) => services.housekeeping.checks(query), filters);

  return (
    <>
      <PageHeader
        title="Housekeeping & infection control"
        subtitle="Cleaning checks across your homes, who is doing them and what failed."
        actions={canStart ? <button type="button" className="btn primary" onClick={() => setSpotCheck(true)}>＋ Spot check</button> : undefined}
      />
      <HousekeepingTabs />
      {canView ? (
        <>
          <HousekeepingStatsTiles />
          <div className="card flush">
            <ListToolbar values={{ search }} onChange={(values) => setSearch(values['search'] ?? '')} searchPlaceholder="Search by area…">
              <Select aria-label="Which checks" value={view} onChange={(event) => setView(event.target.value)} style={{ width: 'auto' }}>
                {CHECK_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </ListToolbar>
            {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
            <DataTable
              loading={list.loading}
              rows={list.rows}
              rowKey={(row) => row.id}
              onRowClick={(row) => router.push(`/housekeeping/checks/detail/?id=${row.id}`)}
              emptyTitle="No checks to show"
              emptyHint="Checks appear here on the day they are due."
              columns={[
                { key: 'area', header: 'Area', render: (row) => <><div className="cell-title">{row.area}</div><div className="cell-sub">{row.careHomeName}{row.isSpotCheck ? ' · Spot check' : row.scheduleTitle ? ` · ${row.scheduleTitle}` : ''}</div></> },
                { key: 'due', header: 'Due', render: (row) => formatDate(row.scheduledFor) },
                { key: 'who', header: 'Who', render: (row) => row.completedByName ?? row.assigneeName ?? <span className="muted">Anyone</span> },
                { key: 'state', header: 'State', render: (row) => <StatusFrom map={CHECK_STATE_TONES} value={row.state} /> },
                { key: 'result', header: 'Result', render: (row) => (row.passed === null ? <span className="muted">–</span> : <><StatusFrom map={CHECK_RESULT_TONES} value={row.passed ? 'PASS' : 'FAIL'} /><div className="cell-sub">{row.score}%</div></>) },
              ]}
            />
            <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
          </div>
        </>
      ) : (
        <div className="card empty"><strong>You can do housekeeping checks but not browse them.</strong><p>Your checks arrive as tasks in My tasks.</p></div>
      )}
      {spotCheck ? <SpotCheckPanel onClose={() => setSpotCheck(false)} onStarted={(check) => router.push(`/housekeeping/checks/detail/?id=${check.id}`)} /> : null}
    </>
  );
}

export default function HousekeepingPage() {
  return (
    <Suspense fallback={null}>
      <ChecksView />
    </Suspense>
  );
}
