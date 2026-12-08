'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import type { CqcAssessmentSummary } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { RatingBadge } from '../../../../../components/compliance/CqcPerformanceCard';
import { InspectionOutcomes } from '../../../../../components/inspections/InspectionOutcomes';
import { InspectionSetupPanel } from '../../../../../components/inspections/InspectionSetupPanel';
import { ASSESSMENT_STATUS_TONES, ASSESSMENT_TYPE_LABELS, INSPECTION_CATEGORY_LABELS } from '../../../../../constants/cqc-ui';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../../store/care-home.store';

const STATUS_OPTIONS = Object.entries(ASSESSMENT_STATUS_TONES).map(([value, entry]) => ({ value, label: entry.label }));
const TYPE_OPTIONS = Object.entries(ASSESSMENT_TYPE_LABELS).filter(([value]) => value !== 'INITIAL').map(([value, label]) => ({ value, label }));
type Segment = 'MOCK' | 'EXTERNAL';

function InspectionsList() {
  const router = useRouter();
  const params = useSearchParams();
  const canStart = usePermission('compliance:create');
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const [segment, setSegment] = useState<Segment>(params.get('group') === 'EXTERNAL' ? 'EXTERNAL' : 'MOCK');
  const [starting, setStarting] = useState(params.get('start') === '1');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', assessmentStatus: params.get('assessmentStatus') ?? '', assessmentType: '' });
  const list = usePaginatedList<CqcAssessmentSummary>((query) => services.cqc.assessments(query), { ...filters, careHomeId: careHomeContext, group: segment });

  return (
    <>
      <PageHeader
        title="Inspections"
        subtitle="Mock inspections of one home, across homes or for the whole group, and external inspections with their official outcomes."
        actions={canStart ? <button type="button" className="btn primary" onClick={() => setStarting(true)}>＋ {segment === 'EXTERNAL' ? 'Set up an external inspection' : 'Start a mock inspection'}</button> : null}
      />
      <div className="seg" role="group" aria-label="Kind of inspection">
        <button type="button" className={segment === 'MOCK' ? 'on' : undefined} aria-pressed={segment === 'MOCK'} onClick={() => setSegment('MOCK')}>Mock inspections</button>
        <button type="button" className={segment === 'EXTERNAL' ? 'on' : undefined} aria-pressed={segment === 'EXTERNAL'} onClick={() => setSegment('EXTERNAL')}>External inspections</button>
      </div>
      {segment === 'EXTERNAL' ? <div style={{ marginBottom: '1rem' }}><InspectionOutcomes careHomeId={careHomeContext} /></div> : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search inspections…" filters={[{ key: 'assessmentStatus', label: 'statuses', options: STATUS_OPTIONS }, { key: 'assessmentType', label: 'types', options: TYPE_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => router.push(`/compliance/cqc/assessments/detail/?id=${row.id}`)}
          emptyTitle={segment === 'EXTERNAL' ? 'No external inspections set up' : 'No mock inspections yet'}
          emptyHint={canStart ? 'Use the button above to start one.' : undefined}
          columns={[
            { key: 'name', header: 'Inspection', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.reference} · {ASSESSMENT_TYPE_LABELS[row.type]}{row.seriesId ? ' · repeats' : ''}</div></> },
            { key: 'scope', header: 'Scope', render: (row) => <>{INSPECTION_CATEGORY_LABELS[row.category]}<div className="cell-sub">{row.careHomeName}</div></> },
            { key: 'framework', header: 'Frameworks', render: (row) => row.frameworkNames.join(', ') },
            { key: 'lead', header: 'Lead', render: (row) => row.leadName },
            { key: 'progress', header: 'Answered', render: (row) => `${row.itemsAnswered} of ${row.itemsTotal}` },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={ASSESSMENT_STATUS_TONES} value={row.status} />{row.waitingOn ? <div className="cell-sub">Waiting on {row.waitingOn.name}</div> : null}</> },
            { key: 'rating', header: 'Rating', render: (row) => (row.status === 'APPROVED' ? <RatingBadge rating={row.rating} /> : <span className="muted">Not rated</span>) },
            { key: 'period', header: 'Dates', render: (row) => `${formatDate(row.periodStart)} – ${formatDate(row.periodEnd)}` },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {starting && canStart ? <InspectionSetupPanel external={segment === 'EXTERNAL'} onClose={() => setStarting(false)} onStarted={(id) => router.push(`/compliance/cqc/assessments/detail/?id=${id}`)} /> : null}
    </>
  );
}

export default function InspectionsPage() {
  return <Suspense fallback={null}><InspectionsList /></Suspense>;
}
