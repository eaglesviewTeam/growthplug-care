'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { CarePlanSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { CareBanner } from '../../../../components/care/CareBanner';
import { CarePlanPanel } from '../../../../components/care/CarePlanPanel';
import { CareTabs } from '../../../../components/care/CareTabs';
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
      <CareTabs />
      {canView ? (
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
      ) : (
        <div className="card empty"><strong>You do not have access to care plans.</strong></div>
      )}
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
