'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import type { IpcOutbreakSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { HousekeepingStatsTiles } from '../../../../components/housekeeping/HousekeepingStatsTiles';
import { HousekeepingTabs } from '../../../../components/housekeeping/HousekeepingTabs';
import { OutbreakPanel } from '../../../../components/housekeeping/OutbreakPanel';
import { OUTBREAK_STATUS_OPTIONS, OUTBREAK_STATUS_TONES, OUTBREAK_TYPE_OPTIONS } from '../../../../constants/housekeeping';
import { OUTBREAK_TYPE_LABELS } from '@growthplug-care/shared-types';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function OutbreaksView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('housekeeping:view');
  const canRaise = usePermission('housekeeping:create');
  const [raising, setRaising] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({ search: '', status: '', type: '' });
  const [active, setActive] = useState(params.get('active') ?? '');
  const filters = useMemo(() => ({ ...values, careHomeId: careHomeContext, ...(active ? { active } : {}) }), [values, careHomeContext, active]);
  const list = usePaginatedList<IpcOutbreakSummary>((query) => services.housekeeping.outbreaks(query), filters);

  return (
    <>
      <PageHeader
        title="Infection outbreaks"
        subtitle="Suspected and confirmed outbreaks, who is leading the response and whether the authority has been told."
        actions={canRaise ? <button type="button" className="btn primary" onClick={() => setRaising(true)}>＋ Raise an outbreak</button> : undefined}
      />
      <HousekeepingTabs />
      {canView ? (
        <>
          <HousekeepingStatsTiles />
          <div className="card flush">
            <ListToolbar values={values} onChange={setValues} searchPlaceholder="Search by reference or area…" filters={[{ key: 'status', label: 'statuses', options: OUTBREAK_STATUS_OPTIONS }, { key: 'type', label: 'infections', options: OUTBREAK_TYPE_OPTIONS }]}>
              {active ? <button type="button" className="btn small" onClick={() => setActive('')}>Only active ✕</button> : null}
            </ListToolbar>
            {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
            <DataTable
              loading={list.loading}
              rows={list.rows}
              rowKey={(row) => row.id}
              onRowClick={(row) => router.push(`/housekeeping/outbreaks/detail/?id=${row.id}`)}
              emptyTitle="No outbreaks to show"
              emptyHint="That is good news."
              columns={[
                { key: 'outbreak', header: 'Outbreak', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.careHomeName} · {OUTBREAK_TYPE_LABELS[row.type]}</div></> },
                { key: 'started', header: 'Started', render: (row) => formatDate(row.startedAt) },
                { key: 'people', header: 'Affected', render: (row) => `${row.residentsAffected} residents, ${row.staffAffected} staff` },
                { key: 'status', header: 'Status', render: (row) => <StatusFrom map={OUTBREAK_STATUS_TONES} value={row.status} /> },
                { key: 'authority', header: 'Authority', render: (row) => (row.reportedToAuthorityAt ? `Told ${formatDate(row.reportedToAuthorityAt)}` : row.authorityReportingExpected ? <span className="badge a">Report needed</span> : <span className="muted">–</span>) },
              ]}
            />
            <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
          </div>
        </>
      ) : (
        <div className="card empty"><strong>You can raise an outbreak but not read the others.</strong><p>The home manager and infection control leads are told as soon as you raise one.</p></div>
      )}
      {raising ? <OutbreakPanel onClose={() => setRaising(false)} onSaved={(created, canOpen) => (created?.id && canOpen ? router.push(`/housekeeping/outbreaks/detail/?id=${created.id}`) : list.reload())} /> : null}
    </>
  );
}

export default function OutbreaksPage() {
  return (
    <Suspense fallback={null}>
      <OutbreaksView />
    </Suspense>
  );
}
