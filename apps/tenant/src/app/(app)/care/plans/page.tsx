'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { CarePlanSummary, CareResidentRef } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { CareBanner } from '../../../../components/care/CareBanner';
import { CarePlanUsageView } from '../../../../components/care/CarePlanUsageView';
import { CarePlanPanel } from '../../../../components/care/CarePlanPanel';
import { CARE_PLAN_DOMAIN_OPTIONS, CARE_PLAN_STATUS_OPTIONS, CARE_PLAN_STATUS_TONES, REVIEW_STATE_OPTIONS, REVIEW_STATE_TONES } from '../../../../constants/care';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

function PlansView() {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('clinical:view');
  const canWrite = usePermission('clinical:edit');
  const [writing, setWriting] = useState(false);
  const [view, setView] = useState<'plans' | 'residents' | 'usage'>('plans');
  const [residentFilters, setResidentFilters] = useState<Record<string, string>>({ search: '', careHomeId: careHomeContext });
  const residentList = usePaginatedList<CareResidentRef>((query) => services.care.residents(query), residentFilters);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '', domain: '', reviewState: '', mine: '', careHomeId: careHomeContext });
  const list = usePaginatedList<CarePlanSummary>((query) => services.care.plans.list(query), filters);

  return (
    <>
      <PageHeader
        title="Care plans"
        subtitle="Every plan, whether it is in use and when it is next reviewed."
        actions={canWrite ? <button type="button" className="btn primary" onClick={() => setWriting(true)}>＋ Write a care plan</button> : undefined}
      />
      <CareBanner />
      <div className="seg" role="group" aria-label="How to look at care plans">
        <button type="button" className={view === 'plans' ? 'on' : undefined} onClick={() => setView('plans')}>Plans</button>
        <button type="button" className={view === 'residents' ? 'on' : undefined} onClick={() => setView('residents')}>Residents</button>
        <button type="button" className={view === 'usage' ? 'on' : undefined} onClick={() => setView('usage')}>Where each plan is used</button>
      </div>
      {canView && view === 'usage' ? <CarePlanUsageView careHomeId={careHomeContext} /> : null}
      {view === 'residents' ? (
        <div className="card flush">
          <ListToolbar values={residentFilters} onChange={setResidentFilters} searchPlaceholder="Search by name or reference…" />
          {residentList.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{residentList.error}</div> : null}
          <DataTable
            loading={residentList.loading}
            rows={residentList.rows}
            rowKey={(row) => row.id}
            onRowClick={(row) => router.push(`/care/residents/journey/?id=${row.id}`)}
            emptyTitle="No residents to show"
            columns={[
              { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title"><Link href={`/care/residents/journey/?id=${row.id}`}>{row.name}</Link></div><div className="cell-sub">{row.reference} · {row.careHomeName}</div></> },
              { key: 'room', header: 'Room', render: (row) => row.roomName ?? <span className="muted">None</span> },
              { key: 'open', header: '', render: (row) => <Link className="btn small" href={`/care/residents/journey/?id=${row.id}`}>See the whole care plan</Link> },
            ]}
          />
          <Paginator page={residentList.page} totalPages={residentList.totalPages} totalItems={residentList.totalItems} limit={residentList.meta?.limit} onPageChange={residentList.setPage} />
        </div>
      ) : null}
      {canView && view === 'plans' ? (
        <div className="card flush">
          <ListToolbar
            values={filters}
            onChange={setFilters}
            searchPlaceholder="Search by plan, name or reference…"
            filters={[
              { key: 'status', label: 'statuses', options: CARE_PLAN_STATUS_OPTIONS },
              { key: 'domain', label: 'areas of care', options: CARE_PLAN_DOMAIN_OPTIONS },
              { key: 'reviewState', label: 'reviews', options: REVIEW_STATE_OPTIONS },
            ]}
          >
            <Select aria-label="Whose plans" value={filters['mine']} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} style={{ width: 'auto' }}>
              <option value="">All plans I can see</option>
              <option value="true">Only the ones I wrote</option>
            </Select>
          </ListToolbar>
          {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
          <DataTable
            loading={list.loading}
            rows={list.rows}
            rowKey={(row) => row.id}
            onRowClick={(row) => router.push(`/care/plans/detail/?id=${row.id}`)}
            emptyTitle="No care plans to show"
            emptyHint={canWrite ? 'Use “Write a care plan” to start one.' : undefined}
            columns={[
              { key: 'plan', header: 'Plan', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{row.reference} · {row.domain} · version {row.versionNumber}</div></> },
              { key: 'resident', header: 'Resident', render: (row) => <><div>{row.resident.name}</div><div className="cell-sub">{row.resident.careHomeName}</div></> },
              { key: 'status', header: 'Status', render: (row) => <StatusFrom map={CARE_PLAN_STATUS_TONES} value={row.status} /> },
              { key: 'review', header: 'Next review', render: (row) => (row.reviewDate ? <><StatusFrom map={REVIEW_STATE_TONES} value={row.reviewState} /><div className="cell-sub">{formatDate(row.reviewDate)}</div></> : <span className="muted">Not set</span>) },
              { key: 'author', header: 'Written by', render: (row) => row.authorName },
            ]}
          />
          <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
        </div>
      ) : !canView ? (
        <div className="card empty"><strong>You do not have access to care plans.</strong></div>
      ) : null}
      {writing ? <CarePlanPanel onClose={() => setWriting(false)} onSaved={(plan) => router.push(`/care/plans/detail/?id=${plan.id}`)} /> : null}
    </>
  );
}

export default function CarePlansPage() {
  return (
    <Suspense fallback={null}>
      <PlansView />
    </Suspense>
  );
}
