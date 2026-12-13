'use client';

import { useEffect, useState } from 'react';
import type { CareAssignmentView, CareDailyLogView } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, PageHeader, Paginator, StatusFrom, TextField, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { DayCalendar } from '../../../../components/care/daily/DayCalendar';
import { ACTIVITY_STATE_TONES } from '../../../../constants/care-daily';
import { isoDay } from '../../../../lib/care-dates';
import { services } from '../../../../lib/api';
import { useCareHomeStore } from '../../../../store/care-home.store';
import { PersonLabel } from '../../../../components/PersonLabel';

/** How the day is going: who is caring for whom, and what has been recorded. For earlier days, change the date. */
export default function StaffAllocationOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [date, setDate] = useState(() => isoDay(new Date()));
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [assignments, setAssignments] = useState<CareAssignmentView[]>([]);
  const [counts, setCounts] = useState({ DONE: 0, NOT_DONE: 0, REFUSED: 0 });
  const filters = { startDate: date, endDate: date, careHomeId };
  const list = usePaginatedList<CareDailyLogView>((query) => services.careDaily.dailyLog(query), filters);

  useEffect(() => {
    services.careDaily.assignments({ limit: 100, ...(careHomeId ? { careHomeId } : {}) }).then((result) => setAssignments(result.data)).catch(() => setAssignments([]));
  }, [careHomeId]);
  useEffect(() => {
    (['DONE', 'NOT_DONE', 'REFUSED'] as const).forEach((outcome) => {
      services.careDaily.dailyLog({ outcome, startDate: date, endDate: date, limit: 1, ...(careHomeId ? { careHomeId } : {}) }).then((result) => setCounts((current) => ({ ...current, [outcome]: result.meta?.totalItems ?? result.data.length }))).catch(() => undefined);
    });
  }, [date, careHomeId]);

  const carers = new Set(assignments.map((row) => row.userId)).size;
  const residents = new Set(assignments.map((row) => row.residentId)).size;
  return (
    <>
      <PageHeader title="Staff allocation" subtitle="Who is caring for whom, and whether the day is on track." />
      <div className="row" style={{ gap: '.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="seg" role="group" aria-label="How to show the day">
          <button type="button" className={view === 'list' ? 'on' : undefined} onClick={() => setView('list')}>List</button>
          <button type="button" className={view === 'calendar' ? 'on' : undefined} onClick={() => setView('calendar')}>Calendar</button>
        </div>
        <TextField label="Date" type="date" value={date} onChange={(value) => value && setDate(value)} />
      </div>
      <div className="grid kpis">
        <KpiCard label="Carers assigned" value={carers} />
        <KpiCard label="Residents assigned" value={residents} />
        <KpiCard label="Recorded as done" value={counts.DONE} tone="g" />
        <KpiCard label="Not done" value={counts.NOT_DONE} tone={counts.NOT_DONE ? 'a' : 'g'} />
        <KpiCard label="Refused" value={counts.REFUSED} />
      </div>
      {view === 'calendar' ? <div className="card"><h3 style={{ marginTop: 0 }}>Pick a day</h3><DayCalendar value={date} onPick={setDate} /></div> : null}
      <div className="card flush">
        <div style={{ padding: '1rem 1rem 0' }}><h3 style={{ margin: 0 }}>Recorded on {date}</h3></div>
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="Nothing recorded on this day"
          columns={[
            { key: 'activity', header: 'Activity', render: (row) => <><div className="cell-title">{row.activityTitle}</div><div className="cell-sub">{row.residentName}</div></> },
            { key: 'outcome', header: 'Outcome', render: (row) => <StatusFrom map={ACTIVITY_STATE_TONES} value={row.outcome} /> },
            { key: 'who', header: 'Recorded by', render: (row) => <><PersonLabel userId={row.recordedById} name={row.recordedByName} /><div className="cell-sub">{formatDateTime(row.recordedAt)}</div></> },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}
