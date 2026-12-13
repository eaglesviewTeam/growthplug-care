'use client';

import { useState } from 'react';
import { SHIFT_REQUEST_KIND_LABELS, type AbsenceView, type ShiftRequestView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, formatDate, usePaginatedList } from '@growthplug-care/shared-ui';
import { AbsencePanel } from '../../../../components/rota/AbsencePanel';
import { DecisionPanel } from '../../../../components/rota/DecisionPanel';
import { REQUEST_STATUS_OPTIONS, REQUEST_STATUS_TONES } from '../../../../constants/rota';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function RotaRequestsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canDecide = usePermission('rota:approve', careHomeId || undefined);
  const [filters, setFilters] = useState<Record<string, string>>({ status: 'PENDING' });
  const [absence, setAbsence] = useState<AbsenceView | null>(null);
  const [request, setRequest] = useState<ShiftRequestView | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<'absence' | 'shifts'>('absence');
  const absences = usePaginatedList<AbsenceView>((query) => services.rotaStaffing.absences(query), { ...filters, careHomeId });
  const requests = usePaginatedList<ShiftRequestView>((query) => services.rotaStaffing.requests(query), { ...filters, careHomeId });
  const describe = (row: ShiftRequestView) => `${formatDate(row.shift.shiftDate)} ${row.shift.startTime}–${row.shift.endTime}`;

  return (
    <>
      <PageHeader title="Leave and requests" subtitle="Absence, swaps and extra shifts waiting for a manager." actions={canDecide ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>Record an absence</button> : null} />
      <ListToolbar values={filters} onChange={setFilters} filters={[{ key: 'status', label: 'statuses', options: REQUEST_STATUS_OPTIONS }]}>
        <div className="seg" role="group" aria-label="Show" style={{ marginBottom: 0 }}>
          <button type="button" className={view === 'absence' ? 'on' : undefined} onClick={() => setView('absence')}>Absence</button>
          <button type="button" className={view === 'shifts' ? 'on' : undefined} onClick={() => setView('shifts')}>Shift requests</button>
        </div>
      </ListToolbar>
      {view === 'absence' ? <div className="card flush">
        {absences.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{absences.error}</div> : null}
        <DataTable
          loading={absences.loading}
          rows={absences.rows}
          rowKey={(row) => row.id}
          onRowClick={canDecide ? (row) => row.status === 'PENDING' && setAbsence(row) : undefined}
          emptyTitle="No absences to show"
          columns={[
            { key: 'who', header: 'Who', render: (row) => <><div className="cell-title">{row.userName}</div><div className="cell-sub">{row.typeLabel}</div></> },
            { key: 'dates', header: 'Dates', render: (row) => `${formatDate(row.startsOn)} to ${formatDate(row.endsOn)}` },
            { key: 'cover', header: 'Shifts to cover', render: (row) => row.affectedShifts },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={REQUEST_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={absences.page} totalPages={absences.totalPages} totalItems={absences.totalItems} limit={absences.meta?.limit} onPageChange={absences.setPage} />
      </div> : null}
      {view === 'shifts' ? <div className="card flush">
        {requests.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{requests.error}</div> : null}
        <DataTable
          loading={requests.loading}
          rows={requests.rows}
          rowKey={(row) => row.id}
          onRowClick={canDecide ? (row) => row.status === 'PENDING' && setRequest(row) : undefined}
          emptyTitle="No shift requests to show"
          columns={[
            { key: 'who', header: 'Who', render: (row) => <><div className="cell-title">{row.requestedByName}</div><div className="cell-sub">{SHIFT_REQUEST_KIND_LABELS[row.kind]}</div></> },
            { key: 'shift', header: 'Shift', render: (row) => describe(row) },
            { key: 'proposed', header: 'Suggested colleague', render: (row) => row.proposedUserName ?? '—' },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={REQUEST_STATUS_TONES} value={row.status} /> },
          ]}
        />
        <Paginator page={requests.page} totalPages={requests.totalPages} totalItems={requests.totalItems} limit={requests.meta?.limit} onPageChange={requests.setPage} />
      </div> : null}
      {adding ? <AbsencePanel careHomeId={careHomeId} forOthers onClose={() => setAdding(false)} onSaved={absences.reload} /> : null}
      {absence ? <DecisionPanel title={`${absence.userName}: ${absence.typeLabel}`} summary={`${formatDate(absence.startsOn)} to ${formatDate(absence.endsOn)}. ${absence.affectedShifts} shifts affected.${absence.note ? `\n${absence.note}` : ''}`} decide={(data) => services.rotaStaffing.decideAbsence(absence.id, data)} onClose={() => setAbsence(null)} onSaved={absences.reload} /> : null}
      {request ? <DecisionPanel title={`${request.requestedByName}: ${SHIFT_REQUEST_KIND_LABELS[request.kind]}`} summary={`${describe(request)}${request.note ? `\n${request.note}` : ''}`} swapShift={request.kind === 'SWAP' ? { careHomeId: request.shift.careHomeId, proposedUserId: request.proposedUserId, requestedById: request.requestedById } : undefined} decide={(data) => services.rotaStaffing.decideRequest(request.id, data)} onClose={() => setRequest(null)} onSaved={requests.reload} /> : null}
    </>
  );
}
