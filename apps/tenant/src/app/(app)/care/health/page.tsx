'use client';

import { useState } from 'react';
import type { CareResidentRef, ObservationView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import Link from 'next/link';
import { ResidentPicker } from '../../../../components/care/ResidentPicker';
import { RecordObservationsPanel } from '../../../../components/care/RecordObservationsPanel';
import { OBSERVATION_TYPE_OPTIONS } from '../../../../constants/care';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Observations: the readings carers have taken, newest first, with a way to record more. */
export default function HealthObservationsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canRecord = usePermission('clinical:create');
  const [filters, setFilters] = useState<Record<string, string>>({ type: '', flagged: '', careHomeId });
  const [recording, setRecording] = useState<CareResidentRef | null>(null);
  const [picking, setPicking] = useState(false);
  const list = usePaginatedList<ObservationView>((query) => services.care.observations.list(query), { ...filters, careHomeId });
  const typeLabel = (value: string) => OBSERVATION_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
  return (
    <>
      <PageHeader title="Health and wellbeing" subtitle="Readings carers have taken. A reading outside the usual range is flagged for a clinical lead." actions={<><Link href="/care/health/categories/" className="btn">Kinds of reading</Link>{canRecord ? <button type="button" className="btn primary" onClick={() => setPicking(true)}>Record readings</button> : null}</>} />
      {picking && canRecord ? <div style={{ marginBottom: '1rem' }}><ResidentPicker onObservation={(resident) => { setRecording(resident); setPicking(false); }} onAssessment={() => undefined} /></div> : null}
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'type', label: 'kinds of reading', options: OBSERVATION_TYPE_OPTIONS }, { key: 'flagged', label: 'readings', options: [{ value: 'true', label: 'Flagged only' }] }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No readings yet"
          columns={[
            { key: 'type', header: 'Reading', render: (row) => <><div className="cell-title">{row.categoryName ?? typeLabel(row.type)}</div>{row.note ? <div className="cell-sub">{row.note}</div> : null}</> },
            { key: 'value', header: 'Value', render: (row) => (row.valueText ?? `${row.valueNumber ?? ''}${row.valueSecondary !== null ? `/${row.valueSecondary}` : ''} ${row.unit ?? ''}`.trim()) },
            { key: 'flag', header: '', render: (row) => (row.isFlagged ? <span className="badge a">Flagged</span> : null) },
            { key: 'who', header: 'Recorded', render: (row) => <>{row.recordedByName}<div className="cell-sub">{formatDateTime(row.recordedAt)}</div></> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {recording ? <RecordObservationsPanel resident={recording} onClose={() => setRecording(null)} onSaved={() => list.reload()} /> : null}
    </>
  );
}
