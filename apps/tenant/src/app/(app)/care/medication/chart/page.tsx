'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import type { MedicationChart } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextField, formatDateTime } from '@growthplug-care/shared-ui';
import { GpReviewCard } from '../../../../../components/care/medication/GpReviewCard';
import { CHART_DAYS, DOSE_STATUS_TONES } from '../../../../../constants/medication-administration';
import { downloadMedicationChart } from '../../../../../lib/download';
import { usePermission } from '../../../../../lib/usePermission';
import { isoDay } from '../../../../../lib/care-dates';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { PersonLabel } from '../../../../../components/PersonLabel';

function addDays(day: string, amount: number): string {
  return new Date(Date.parse(day) + amount * 86_400_000).toISOString().slice(0, 10);
}

/** One resident's medication chart: each medicine and time down the side, each day across. */
function Chart() {
  const residentId = useSearchParams().get('id') ?? '';
  const [to, setTo] = useState(() => isoDay(new Date()));
  const [chart, setChart] = useState<MedicationChart | null>(null);
  const [view, setView] = useState<'chart' | 'gp' | 'asNeeded'>('chart');
  const [error, setError] = useState('');
  const from = addDays(to, -(CHART_DAYS - 1));
  const canExport = usePermission('medication:export', chart?.doses[0]?.careHomeId);

  useEffect(() => {
    if (!residentId) return;
    services.careMedication.chart(residentId, from, to).then((result) => { setChart(result); setError(''); }).catch((failure) => setError(messageOf(failure)));
  }, [residentId, from, to]);

  const days = useMemo(() => Array.from({ length: CHART_DAYS }, (_, index) => addDays(from, index)), [from]);
  const rows = useMemo(() => {
    const byKey = new Map<string, { label: string; time: string; cells: Map<string, NonNullable<MedicationChart>['doses'][number]> }>();
    for (const dose of chart?.doses ?? []) {
      const time = new Date(dose.dueAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: chart?.timezone });
      const key = `${dose.scheduleId}|${time}`;
      const row = byKey.get(key) ?? { label: dose.medicationName, time, cells: new Map() };
      row.cells.set(new Date(dose.dueAt).toLocaleDateString('en-CA', { timeZone: chart?.timezone }), dose);
      byKey.set(key, row);
    }
    return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label) || a.time.localeCompare(b.time));
  }, [chart]);

  return (
    <>
      <PageHeader title={chart ? `Medication chart: ${chart.residentName}` : 'Medication chart'} subtitle="Each dose due, and what was done. Viewing this chart is logged." actions={<><TextField label="Up to" type="date" value={to} onChange={setTo} />{canExport ? <button type="button" className="btn" onClick={() => downloadMedicationChart(residentId, from, to).catch((failure) => setError(messageOf(failure)))}>Download PDF</button> : null}</>} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="seg" role="group" aria-label="Show">
        <button type="button" className={view === 'chart' ? 'on' : undefined} onClick={() => setView('chart')}>Chart</button>
        <button type="button" className={view === 'gp' ? 'on' : undefined} onClick={() => setView('gp')}>GP review</button>
        {chart?.asNeededRecords.length ? <button type="button" className={view === 'asNeeded' ? 'on' : undefined} onClick={() => setView('asNeeded')}>As-needed doses</button> : null}
      </div>
      {view === 'chart' ? <div className="card flush" style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th>Medicine</th>{days.map((day) => <th key={day}>{day.slice(5)}</th>)}</tr></thead>
          <tbody>
            {rows.length ? rows.map((row) => (
              <tr key={`${row.label}${row.time}`}>
                <td><div className="cell-title">{row.label}</div><div className="cell-sub">{row.time}</div></td>
                {days.map((day) => { const dose = row.cells.get(day); return <td key={day}>{dose ? <StatusFrom map={DOSE_STATUS_TONES} value={dose.status} /> : <span className="muted">–</span>}</td>; })}
              </tr>
            )) : <tr><td colSpan={days.length + 1} className="muted">No scheduled doses in this period.</td></tr>}
          </tbody>
        </table>
      </div> : null}
      {chart && view === 'gp' ? <GpReviewCard residentId={residentId} careHomeId={chart.doses[0]?.careHomeId} /> : null}
      {view === 'asNeeded' && chart?.asNeededRecords.length ? (
        <div className="card">
          {chart.asNeededRecords.map((record) => <p key={record.id} className="small-text"><strong>{record.medicationName}</strong> · {formatDateTime(record.recordedAt)} · <PersonLabel userId={record.recordedById} name={record.recordedByName} /> · {record.note}{record.effect ? ` (effect: ${record.effect})` : ''}{record.isSuperseded ? ' · corrected' : ''}</p>)}
        </div>
      ) : null}
    </>
  );
}

export default function MedicationChartPage() {
  return <Suspense fallback={null}><Chart /></Suspense>;
}
