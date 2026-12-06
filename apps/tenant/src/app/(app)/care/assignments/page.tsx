'use client';

import { useEffect, useState } from 'react';
import type { CareAssignmentView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CareTabs } from '../../../../components/care/CareTabs';
import { AssignPanel } from '../../../../components/care/daily/AssignPanel';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function AssignmentsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', careHomeId });
  const [assigning, setAssigning] = useState(false);
  const list = usePaginatedList<CareAssignmentView>((query) => services.careDaily.assignments(query), filters);
  useEffect(() => setFilters((current) => ({ ...current, careHomeId })), [careHomeId]);

  async function end(id: string) {
    try {
      await services.careDaily.endAssignment(id);
      list.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Care assignments" subtitle="Which staff look after which residents. Carers see only the residents assigned to them." actions={<button type="button" className="btn primary" onClick={() => setAssigning(true)}>Assign residents</button>} />
      <CareTabs />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by resident…" />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No one is assigned yet"
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => <><div className="cell-title">{row.residentName}</div><div className="cell-sub">{row.careHomeName}</div></> },
            { key: 'staff', header: 'Staff member', render: (row) => row.userName },
            { key: 'dates', header: 'Dates', render: (row) => `${formatDate(row.startsOn)} to ${row.endsOn ? formatDate(row.endsOn) : 'further notice'}` },
            { key: 'end', header: '', render: (row) => <button type="button" className="btn small" onClick={() => end(row.id)}>End</button> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {assigning ? <AssignPanel careHomeId={careHomeId} onClose={() => setAssigning(false)} onSaved={list.reload} /> : null}
    </>
  );
}
