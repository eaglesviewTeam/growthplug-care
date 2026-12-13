'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MedicationDueResponse, MedicationRegisterRow } from '@growthplug-care/shared-types';
import { DataTable, PageHeader } from '@growthplug-care/shared-ui';
import { AsNeededPanel } from '../../../../../components/care/medication/AsNeededPanel';
import { TOPICAL_ROUTE_WORDS } from '../../../../../constants/medication-administration';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

/** Medicines given when needed, and creams, patches and other topicals, each with a way to record a dose. */
export default function PrnAndTopicalsPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [data, setData] = useState<MedicationDueResponse | null>(null);
  const [topicals, setTopicals] = useState<MedicationRegisterRow[]>([]);
  const [error, setError] = useState('');
  const [givingId, setGivingId] = useState<string | null>(null);
  const [view, setView] = useState<'prn' | 'topicals'>('prn');

  const load = useCallback(() => {
    services.careMedication.due(careHomeId ? { careHomeId } : undefined).then((result) => { setData(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
    services.careJourney.medicationList({ state: 'current', limit: 100, ...(careHomeId ? { careHomeId } : {}) }).then((result) => setTopicals(result.data.filter((row) => TOPICAL_ROUTE_WORDS.some((word) => (row.route ?? '').toLowerCase().includes(word))))).catch(() => setTopicals([]));
  }, [careHomeId]);
  useEffect(load, [load]);

  const giving = data?.asNeeded.find((row) => row.id === givingId);
  return (
    <>
      <PageHeader title="PRN and topicals" subtitle="Medicines given when a resident needs them. Each dose is checked against the gap and daily limit set for it." />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="seg" role="group" aria-label="Which medicines">
        <button type="button" className={view === 'prn' ? 'on' : undefined} onClick={() => setView('prn')}>As needed (PRN)</button>
        <button type="button" className={view === 'topicals' ? 'on' : undefined} onClick={() => setView('topicals')}>Creams, patches and other topicals</button>
      </div>
      {view === 'prn' ? <div className="card flush">
        <DataTable
          loading={!data && !error}
          rows={data?.asNeeded ?? []}
          rowKey={(row) => row.id}
          emptyTitle="No as-needed medicines"
          emptyHint="Mark a medicine as needed from the Medicines list."
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => row.residentName },
            { key: 'medicine', header: 'Medicine', render: (row) => <><div className="cell-title">{row.medicationName}</div><div className="cell-sub">{row.dose ?? ''}</div></> },
            { key: 'limits', header: 'Limits', render: (row) => [row.minGapMinutes ? `at least ${row.minGapMinutes} minutes apart` : '', row.maxPerDay ? `up to ${row.maxPerDay} a day` : ''].filter(Boolean).join(', ') || <span className="muted">None set</span> },
            { key: 'give', header: '', render: (row) => (data?.permissions.canRecord ? <button type="button" className="btn small primary" onClick={() => setGivingId(row.id)}>Give</button> : null) },
          ]}
        />
      </div> : null}
      {view === 'topicals' ? <div className="card flush">
        <DataTable
          loading={false}
          rows={topicals}
          rowKey={(row) => row.id}
          emptyTitle="No topical medicines"
          emptyHint="Medicines whose route is a cream, patch, ointment, gel or drops appear here."
          columns={[
            { key: 'resident', header: 'Resident', render: (row) => row.residentName },
            { key: 'medicine', header: 'Medicine', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{[row.dose, row.route].filter(Boolean).join(' · ')}</div></> },
            { key: 'when', header: 'When', render: (row) => row.frequency ?? <span className="muted">Not said</span> },
          ]}
        />
      </div> : null}
      {giving ? <AsNeededPanel schedule={giving} onClose={() => setGivingId(null)} onSaved={load} /> : null}
    </>
  );
}
