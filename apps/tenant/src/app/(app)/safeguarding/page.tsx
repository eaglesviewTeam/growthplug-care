'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { SafeguardingSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, RISK_LEVEL_TONES, SideSlider, StatusFrom, formatDate, usePaginatedList, Select } from '@growthplug-care/shared-ui';
import { ConcernForm } from '../../../components/safeguarding/ConcernForm';
import { RISK_LEVEL_OPTIONS } from '../../../constants/list-filters';
import {
  SAFEGUARDING_CATEGORY_OPTIONS,
  SAFEGUARDING_REFERRAL_OPTIONS,
  SAFEGUARDING_REFERRAL_TONES,
  SAFEGUARDING_STATUS_OPTIONS,
  SAFEGUARDING_STATUS_TONES,
  SAFEGUARDING_VIEW_OPTIONS,
  SAFEGUARDING_VIEW_QUERIES,
} from '../../../constants/safeguarding';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function CasesView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [raising, setRaising] = useState(false);
  const [view, setView] = useState(params.get('view') ?? '');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: params.get('status') ?? '', referralStatus: '', severity: '', category: '' });
  const list = usePaginatedList<SafeguardingSummary>((query) => services.safeguarding.list(query), { ...filters, ...(SAFEGUARDING_VIEW_QUERIES[view] ?? {}), careHomeId: careHomeContext });

  return (
    <>
      <PageHeader
        title="Safeguarding"
        subtitle="Concerns about people's safety. Everything here is restricted, and every time a case is opened it is recorded."
        actions={<button type="button" className="btn primary" onClick={() => setRaising(true)}>＋ Raise a concern</button>}
      />
      <div className="alert b" role="note"><span><strong>Restricted.</strong> Only authorised safeguarding staff can see this page. Your access is recorded.</span></div>
      <div className="card flush">
        <ListToolbar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by reference, name or kind of concern…"
          filters={[
            { key: 'status', label: 'stages', options: SAFEGUARDING_STATUS_OPTIONS },
            { key: 'referralStatus', label: 'referral statuses', options: SAFEGUARDING_REFERRAL_OPTIONS },
            { key: 'severity', label: 'seriousness levels', options: RISK_LEVEL_OPTIONS },
            { key: 'category', label: 'kinds of concern', options: SAFEGUARDING_CATEGORY_OPTIONS },
          ]}
        >
          <Select aria-label="Which cases" value={view} onChange={(event) => setView(event.target.value)} style={{ width: 'auto' }}>
            {SAFEGUARDING_VIEW_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </ListToolbar>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/safeguarding/detail/?id=${row.id}`)}
          emptyTitle="No cases to show"
          columns={[
            { key: 'case', header: 'Case', render: (row) => <><div className="cell-title">{row.reference}{row.isConfidential ? ' · confidential' : ''}</div><div className="cell-sub">{row.concernCategory} · {row.careHomeName}</div></> },
            { key: 'individual', header: 'About', render: (row) => row.individualName },
            { key: 'severity', header: 'Seriousness', render: (row) => <StatusFrom map={RISK_LEVEL_TONES} value={row.severity} /> },
            { key: 'status', header: 'Stage', render: (row) => <StatusFrom map={SAFEGUARDING_STATUS_TONES} value={row.status} /> },
            { key: 'referral', header: 'Referral', render: (row) => <StatusFrom map={SAFEGUARDING_REFERRAL_TONES} value={row.referralStatus} /> },
            { key: 'lead', header: 'Lead', render: (row) => row.leadName ?? <span className="tone-r">Needs a lead</span> },
            { key: 'raised', header: 'Raised', render: (row) => formatDate(row.raisedAt) },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      <SideSlider title="Raise a safeguarding concern" open={raising} onClose={() => setRaising(false)}>
        <ConcernForm onCancel={() => setRaising(false)} onRaised={list.reload} />
      </SideSlider>
    </>
  );
}

function RaiseOnlyView() {
  return (
    <>
      <PageHeader title="Raise a safeguarding concern" subtitle="If you are worried about someone's safety, tell us here. It goes only to the people who handle safeguarding." />
      <div className="card" style={{ maxWidth: 720 }}>
        <ConcernForm />
      </div>
    </>
  );
}

export default function SafeguardingPage() {
  const canView = usePermission('safeguarding:view');
  const canRaise = usePermission('safeguarding:create');
  if (!canView && !canRaise) return <div className="card empty"><strong>You do not have access to this area.</strong></div>;
  return (
    <Suspense fallback={null}>
      {canView ? <CasesView /> : <RaiseOnlyView />}
    </Suspense>
  );
}
