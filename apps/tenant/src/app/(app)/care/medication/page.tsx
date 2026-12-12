'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { MedicationRegisterRow } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** The medicines prescribed to residents. Doses given are not recorded here; each resident's journey holds their own list. */
export default function MedicationListPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', state: 'current', careHomeId });
  const list = usePaginatedList<MedicationRegisterRow>((query) => services.careJourney.medicationList(query), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);
  return (
    <>
      <PageHeader title="Medication" subtitle="The medicines each resident is prescribed. Add or stop one from the resident's care journey." />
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
            { key: 'state', header: 'Since', render: (row) => (row.stoppedAt ? <>Stopped {formatDate(row.stoppedAt)}<div className="cell-sub">{row.stopReason}</div></> : row.startDate ? formatDate(row.startDate) : '') },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}
