'use client';

import { useCallback, useEffect, useState } from 'react';
import { APPOINTMENT_KIND_LABELS } from '@growthplug-care/shared-types';
import type { AppointmentView } from '@growthplug-care/shared-types';
import { DataTable, PageHeader, StatusFrom, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { AppointmentPanel } from '../../../../../components/care/health/AppointmentPanel';
import { APPOINTMENT_STATUS_TONES } from '../../../../../constants/resident-health';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** Visits and appointments for residents: the GP, hospital, dentist and so on. */
export default function AppointmentsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canAdd = usePermission('clinical:create');
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const [rows, setRows] = useState<AppointmentView[] | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    setRows(null);
    services.careHealth.appointments({ when, ...(careHomeId ? { careHomeId } : {}) }).then((result) => { setRows(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [when, careHomeId]);
  useEffect(load, [load]);

  async function mark(row: AppointmentView, status: 'DONE' | 'CANCELLED') {
    try {
      await services.careHealth.updateAppointment(row.id, { status });
      toast(status === 'DONE' ? 'Marked as gone ahead.' : 'Cancelled.');
      load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Appointments" subtitle="Visits to the GP, hospital, dentist and others, so staff know who is out and when." actions={canAdd ? <button type="button" className="btn primary" onClick={() => setAdding(true)}>＋ Add an appointment</button> : undefined} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="seg" role="group" aria-label="Which appointments">
        <button type="button" className={when === 'upcoming' ? 'on' : undefined} onClick={() => setWhen('upcoming')}>Coming up</button>
        <button type="button" className={when === 'past' ? 'on' : undefined} onClick={() => setWhen('past')}>Past</button>
      </div>
      <div className="card flush">
        <DataTable
          loading={!rows && !error}
          rows={rows ?? []}
          rowKey={(row) => row.id}
          emptyTitle={when === 'upcoming' ? 'No appointments coming up' : 'No past appointments'}
          columns={[
            { key: 'when', header: 'When', render: (row) => formatDateTime(row.startsAt) },
            { key: 'resident', header: 'Resident', render: (row) => row.residentName },
            { key: 'what', header: 'Appointment', render: (row) => <><div className="cell-title">{row.title}</div><div className="cell-sub">{[APPOINTMENT_KIND_LABELS[row.kind], row.withWhom, row.location].filter(Boolean).join(' · ')}</div>{row.notes ? <div className="cell-sub">{row.notes}</div> : null}</> },
            { key: 'status', header: 'Status', render: (row) => <StatusFrom map={APPOINTMENT_STATUS_TONES} value={row.status} /> },
            { key: 'actions', header: '', render: (row) => (canAdd && row.status === 'SCHEDULED' ? <div className="row"><button type="button" className="btn small" onClick={() => mark(row, 'DONE')}>Went ahead</button><button type="button" className="btn small" onClick={() => mark(row, 'CANCELLED')}>Cancel</button></div> : null) },
          ]}
        />
      </div>
      {adding ? <AppointmentPanel careHomeId={careHomeId} onClose={() => setAdding(false)} onSaved={load} /> : null}
    </>
  );
}
