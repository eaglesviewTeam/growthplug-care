'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { MedicationRegisterRow } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { SchedulePanel } from '../../../../components/care/medication/SchedulePanel';
import { usePermission } from '../../../../lib/usePermission';
import { services } from '../../../../lib/api';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** The medicines prescribed to residents. Set the times here, then record doses on the Medication round. */
export default function MedicationListPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', state: 'current', careHomeId });
  const canConfigure = usePermission('medication:configure');
  const [scheduling, setScheduling] = useState<MedicationRegisterRow | null>(null);
  const list = usePaginatedList<MedicationRegisterRow>((query) => services.careJourney.medicationList(query), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);
  return (
    <>
      <PageHeader title="Medication" subtitle="The medicines each resident is prescribed. Add or stop one from the resident's care journey, and set the times here. Record doses on the Medication round." />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by medicine…" filters={[{ key: 'state', label: 'medicines', options: [{ value: 'current', label: 'Current' }, { value: 'stopped', label: 'Stopped' }] }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No medicines on the list"
          columns={[
            { key: 'name', header: 'Medicine', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{[row.dose, row.route, row.frequency].filter(Boolean).join(' · ')}</div></> },
            { key: 'resident', header: 'Resident', render: (row) => <><Link href={`/care/residents/journey/?id=${row.residentId}`}>{row.residentName}</Link><div className="cell-sub">{row.careHomeName ?? ''}</div></> },
            { key: 'reason', header: 'For', render: (row) => row.reason ?? <span className="muted">Not stated</span> },
            { key: 'prescriber', header: 'Prescriber', render: (row) => row.prescriber ?? <span className="muted">Not stated</span> },
            ...(canConfigure ? [{ key: 'times', header: 'Times', render: (row: MedicationRegisterRow) => (row.stoppedAt ? '' : <button type="button" className="btn small" onClick={() => setScheduling(row)}>Set times</button>) }] : []),
            { key: 'state', header: 'Since', render: (row) => (row.stoppedAt ? <>Stopped {formatDate(row.stoppedAt)}<div className="cell-sub">{row.stopReason}</div></> : row.startDate ? formatDate(row.startDate) : '') },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {scheduling ? <SchedulePanel medicationId={scheduling.id} medicationName={scheduling.name} onClose={() => setScheduling(null)} onSaved={() => undefined} /> : null}
    </>
  );
}
