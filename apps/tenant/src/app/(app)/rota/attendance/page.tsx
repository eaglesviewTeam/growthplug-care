'use client';

import { useState } from 'react';
import { CLOCKING_METHOD_LABELS, type AttendanceCorrectionView, type AttendanceView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, Paginator, StatusFrom, TextField, formatDate, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { CorrectionPanel } from '../../../../components/rota/CorrectionPanel';
import { DecisionPanel } from '../../../../components/rota/DecisionPanel';
import { ATTENDANCE_STATUS_TONES } from '../../../../constants/rota';
import { services } from '../../../../lib/api';
import { clockTime, hoursText } from '../../../../lib/clocking';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

export default function AttendancePage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canEdit = usePermission('timesheet:edit', careHomeId || undefined);
  const canApprove = usePermission('timesheet:approve', careHomeId || undefined);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [view, setView] = useState<'register' | 'corrections'>('register');
  const [correcting, setCorrecting] = useState<AttendanceView | null>(null);
  const [deciding, setDeciding] = useState<AttendanceCorrectionView | null>(null);
  const register = usePaginatedList<AttendanceView>((query) => (careHomeId ? services.attendance.register({ ...query, careHomeId, date }) : Promise.resolve({ data: [], meta: { page: 1, limit: 25, totalItems: 0, totalPages: 0 } } as never)), { careHomeId, date });
  const corrections = usePaginatedList<AttendanceCorrectionView>((query) => services.attendance.corrections({ ...query, status: 'PENDING' }), { careHomeId });

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      register.reload();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  const actions = (row: AttendanceView) => {
    if (!canEdit) return null;
    return (
      <div className="row">
        {!row.clockInAt && row.status !== 'ABSENT' && row.status !== 'SCHEDULED' ? <><button type="button" className="btn small" onClick={() => run(() => services.attendance.assist(row.shift.id, 'CLOCK_IN'))}>Clock in</button><button type="button" className="btn small" onClick={() => run(() => services.attendance.assist(row.shift.id, 'ABSENT'))}>Absent</button></> : null}
        {row.clockInAt && !row.clockOutAt ? <button type="button" className="btn small" onClick={() => run(() => services.attendance.assist(row.shift.id, 'CLOCK_OUT'))}>Clock out</button> : null}
        {row.status === 'AWAITING_VERIFICATION' ? <button type="button" className="btn small" onClick={() => run(() => services.attendance.check(row.shift.id))}>Confirm</button> : null}
        {new Date(row.shift.startAt) < new Date() ? <button type="button" className="btn small" onClick={() => setCorrecting(row)}>Correct</button> : null}
      </div>
    );
  };

  return (
    <>
      <PageHeader title="Attendance" subtitle="Who was rostered and what was clocked." />
      <div className="row inline-fields" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: '.75rem', marginBottom: '.9rem' }}>
        <div className="seg" role="group" aria-label="Show" style={{ marginBottom: 0 }}>
          <button type="button" className={view === 'register' ? 'on' : undefined} onClick={() => setView('register')}>Register</button>
          <button type="button" className={view === 'corrections' ? 'on' : undefined} onClick={() => setView('corrections')}>Corrections waiting{corrections.totalItems ? ` (${corrections.totalItems})` : ''}</button>
        </div>
        {view === 'register' ? <TextField label="Date" type="date" value={date} onChange={(value) => value && setDate(value)} /> : null}
      </div>
      {view !== 'register' ? null : !careHomeId ? <div className="card empty"><strong>Choose a care home to see its register</strong></div> : (
        <div className="card flush">
          {register.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{register.error}</div> : null}
          <DataTable
            loading={register.loading}
            rows={register.rows}
            rowKey={(row) => row.shift.id}
            emptyTitle="Nobody is rostered on this date"
            columns={[
              { key: 'who', header: 'Who', render: (row) => <><div className="cell-title">{row.shift.userName}</div><div className="cell-sub">{row.shift.startTime}–{row.shift.endTime}</div></> },
              { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={ATTENDANCE_STATUS_TONES} value={row.status} />{row.concerns.length ? <div className="cell-sub">{row.concerns.join(' ')}</div> : null}</> },
              { key: 'in', header: 'In and out', render: (row) => <><div>{clockTime(row.clockInAt)} – {clockTime(row.clockOutAt)}</div><div className="cell-sub">{[row.clockInMethod ? CLOCKING_METHOD_LABELS[row.clockInMethod] : '', row.locationVerified === false ? 'Away from the home' : ''].filter(Boolean).join(' · ')}</div></> },
              { key: 'worked', header: 'Worked', render: (row) => hoursText(row.workedMinutes) },
              { key: 'evidence', header: 'Evidence', render: (row) => (row.photoCount ? <span className="badge g">{row.photoCount} photo{row.photoCount === 1 ? '' : 's'}</span> : <span className="muted">None</span>) },
              { key: 'actions', header: '', render: actions },
            ]}
          />
          <Paginator page={register.page} totalPages={register.totalPages} totalItems={register.totalItems} limit={register.meta?.limit} onPageChange={register.setPage} />
        </div>
      )}
      {view === 'corrections' ? <div className="card flush">
        <DataTable
          loading={corrections.loading}
          rows={corrections.rows}
          rowKey={(row) => row.id}
          onRowClick={canApprove ? setDeciding : undefined}
          emptyTitle="No corrections are waiting"
          columns={[
            { key: 'who', header: 'Who', render: (row) => <><div className="cell-title">{row.userName}</div><div className="cell-sub">Asked by {row.requestedByName}</div></> },
            { key: 'date', header: 'Shift', render: (row) => formatDate(row.shift.shiftDate) },
            { key: 'times', header: 'Corrected times', render: (row) => `${clockTime(row.clockInAt)} – ${clockTime(row.clockOutAt)}, ${row.breakMinutes} min break` },
            { key: 'reason', header: 'Why', render: (row) => row.reason },
          ]}
        />
        <Paginator page={corrections.page} totalPages={corrections.totalPages} totalItems={corrections.totalItems} limit={corrections.meta?.limit} onPageChange={corrections.setPage} />
      </div> : null}
      {correcting ? <CorrectionPanel attendance={correcting} byManager onClose={() => setCorrecting(null)} onSaved={corrections.reload} /> : null}
      {deciding ? <DecisionPanel title={`Correction for ${deciding.userName}`} summary={`${formatDate(deciding.shift.shiftDate)}: ${clockTime(deciding.clockInAt)} – ${clockTime(deciding.clockOutAt)}, ${deciding.breakMinutes} min break.\n${deciding.reason}`} decide={(data) => services.attendance.decideCorrection(deciding.id, data)} onClose={() => setDeciding(null)} onSaved={() => { corrections.reload(); register.reload(); }} /> : null}
    </>
  );
}
