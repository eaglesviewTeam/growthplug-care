'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { DueDose, MedicationDueResponse } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, PageHeader, StatusFrom, TextField, formatDateTime } from '@growthplug-care/shared-ui';
import { AsNeededPanel } from '../../../../../components/care/medication/AsNeededPanel';
import { RecordDosePanel } from '../../../../../components/care/medication/RecordDosePanel';
import { DOSE_STATUS_TONES } from '../../../../../constants/medication-administration';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';
import { PersonLabel } from '../../../../../components/PersonLabel';

/** The medication round: what is due, what is late or missed, and what has been done. */
export default function MedicationRoundPage() {
  const [view, setView] = useState<'scheduled' | 'asNeeded'>('scheduled');
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [date, setDate] = useState('');
  const [data, setData] = useState<MedicationDueResponse | null>(null);
  const [alerts, setAlerts] = useState<{ residentId: string; residentName: string; medicationName: string }[]>([]);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState<{ dose: DueDose; correcting: boolean } | null>(null);
  const [asNeededId, setAsNeededId] = useState<string | null>(null);

  const load = useCallback(() => {
    services.careMedication.due({ ...(careHomeId ? { careHomeId } : {}), ...(date ? { date } : {}) }).then((result) => { setData(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
    services.careMedication.alerts().then(setAlerts).catch(() => setAlerts([]));
  }, [careHomeId, date]);
  useEffect(load, [load]);

  const doses = data?.doses ?? [];
  const count = (...statuses: string[]) => doses.filter((dose) => statuses.includes(dose.status)).length;
  const asNeeded = data?.asNeeded.find((row) => row.id === asNeededId);

  return (
    <>
      <PageHeader title="Medication round" subtitle="Record each dose as it is given, refused or not given. Records cannot be changed; a manager adds a correction." actions={<TextField label="Day" type="date" value={date || data?.date || ''} onChange={setDate} />} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {alerts.length ? <div className="alert a" role="alert"><strong>Refused three times in a row:</strong> {alerts.map((row) => `${row.residentName} (${row.medicationName})`).join(', ')}</div> : null}
      <div className="grid kpis compact">
        <KpiCard label="Due now" value={count('DUE')} tone={count('DUE') ? 'b' : undefined} />
        <KpiCard label="Late" value={count('LATE')} tone={count('LATE') ? 'a' : undefined} />
        <KpiCard label="Missed" value={count('MISSED')} tone={count('MISSED') ? 'r' : undefined} />
        <KpiCard label="Given" value={count('GIVEN')} tone="g" />
      </div>
      {data?.asNeeded.length ? (
        <div className="seg" role="group" aria-label="Show">
          <button type="button" className={view === 'scheduled' ? 'on' : undefined} onClick={() => setView('scheduled')}>Scheduled doses</button>
          <button type="button" className={view === 'asNeeded' ? 'on' : undefined} onClick={() => setView('asNeeded')}>As-needed medicines</button>
        </div>
      ) : null}
      {view === 'scheduled' || !data?.asNeeded.length ? <div className="card flush">
        <DataTable
          loading={!data && !error}
          rows={doses}
          rowKey={(row) => row.key}
          emptyTitle="No doses are due"
          emptyHint="Add times to a medicine from the Medication list."
          columns={[
            { key: 'due', header: 'Due', render: (row) => formatDateTime(row.dueAt) },
            { key: 'resident', header: 'Resident', render: (row) => <Link href={`/care/medication/chart/?id=${row.residentId}`}>{row.residentName}</Link> },
            { key: 'medicine', header: 'Medicine', render: (row) => <><div className="cell-title">{row.medicationName}</div><div className="cell-sub">{[row.dose, row.route].filter(Boolean).join(' · ')}{row.requiresWitness ? ' · second check needed' : ''}</div></> },
            { key: 'status', header: 'Status', render: (row) => <><StatusFrom map={DOSE_STATUS_TONES} value={row.status} />{row.record ? <div className="cell-sub"><PersonLabel userId={row.record.recordedById} name={row.record.recordedByName} />{row.record.witnessName ? `, checked by ${row.record.witnessName}` : ''}{row.record.isLate ? ' · late' : ''}{row.record.correctsId ? ' · corrected' : ''}</div> : null}</> },
            { key: 'action', header: '', render: (row) => !data ? null : row.record ? (data.permissions.canWitness ? <button type="button" className="btn small" onClick={() => setRecording({ dose: row, correcting: true })}>Correct</button> : null) : data.permissions.canRecord && row.status !== 'UPCOMING' ? <button type="button" className="btn small primary" onClick={() => setRecording({ dose: row, correcting: false })}>Record</button> : null },
          ]}
        />
      </div> : null}
      {view === 'asNeeded' && data?.asNeeded.length ? (
        <div className="card">
          <DataTable
            loading={false}
            rows={data.asNeeded}
            rowKey={(row) => row.id}
            emptyTitle="None"
            columns={[
              { key: 'resident', header: 'Resident', render: (row) => row.residentName },
              { key: 'medicine', header: 'Medicine', render: (row) => <><div className="cell-title">{row.medicationName}</div><div className="cell-sub">{[row.dose, row.minGapMinutes ? `at least ${row.minGapMinutes} min apart` : '', row.maxPerDay ? `up to ${row.maxPerDay} a day` : ''].filter(Boolean).join(' · ')}</div></> },
              { key: 'action', header: '', render: (row) => data.permissions.canRecord ? <button type="button" className="btn small" onClick={() => setAsNeededId(row.id)}>Give</button> : null },
            ]}
          />
        </div>
      ) : null}
      {recording ? <RecordDosePanel dose={recording.dose} correcting={recording.correcting} canAddLateEntry={data?.permissions.canWitness ?? false} onClose={() => setRecording(null)} onSaved={load} /> : null}
      {asNeeded ? <AsNeededPanel schedule={asNeeded} onClose={() => setAsNeededId(null)} onSaved={load} /> : null}
    </>
  );
}
