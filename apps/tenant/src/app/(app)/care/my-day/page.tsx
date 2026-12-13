'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { CareActivityToday, CareDay } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextField, formatDate } from '@growthplug-care/shared-ui';
import { DayCalendar } from '../../../../components/care/daily/DayCalendar';
import { LogActivityPanel } from '../../../../components/care/daily/LogActivityPanel';
import { ACTIVITY_STATE_TONES } from '../../../../constants/care-daily';
import { MAX_RANGE_DAYS } from '../../../../constants/care-dates';
import { addDays, daysBetween, isoDay } from '../../../../lib/care-dates';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { PersonLabel } from '../../../../components/PersonLabel';

export default function MyDayPage() {
  const canView = usePermission('clinical:view');
  const [date, setDate] = useState(() => isoDay(new Date()));
  const [rangeEnd, setRangeEnd] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [days, setDays] = useState<CareDay[]>([]);
  const [error, setError] = useState('');
  const [logging, setLogging] = useState<{ activity: CareActivityToday; residentName: string; residentId: string; date: string } | null>(null);

  const load = useCallback(() => {
    const last = rangeEnd && rangeEnd >= date ? rangeEnd : date;
    setError('');
    Promise.all(daysBetween(date, last, MAX_RANGE_DAYS).map((entry) => services.careDaily.myDay(entry))).then(setDays).catch((failure) => setError(messageOf(failure)));
  }, [date, rangeEnd]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="My residents" subtitle={days.length ? (days.length > 1 ? `Care planned from ${formatDate(days[0].date)} to ${formatDate(days[days.length - 1].date)}` : `Care planned for ${formatDate(days[0].date)}`) : 'Your residents and today’s care'} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card" style={{ padding: '.75rem 1rem' }}>
        <div className="row" style={{ gap: '.6rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="row" style={{ gap: '.35rem', alignItems: 'flex-end' }}>
            <button type="button" className="btn small" aria-label="Previous day" onClick={() => { setDate(addDays(date, -1)); setRangeEnd(''); }}>‹</button>
            <TextField label="From" type="date" value={date} onChange={(value) => value && setDate(value)} />
            <button type="button" className="btn small" aria-label="Next day" onClick={() => { setDate(addDays(date, 1)); setRangeEnd(''); }}>›</button>
          </div>
          <TextField label="To (optional)" type="date" value={rangeEnd} onChange={setRangeEnd} />
          <div className="row" style={{ gap: '.35rem' }}>
            <button type="button" className="btn small" onClick={() => { setDate(isoDay(new Date())); setRangeEnd(''); }}>Today</button>
            <button type="button" className="btn small" aria-expanded={showCalendar} onClick={() => setShowCalendar((value) => !value)}>{showCalendar ? 'Hide calendar' : 'Calendar'}</button>
          </div>
        </div>
        <p className="muted small-text" style={{ margin: '.5rem 0 0' }}>Pick one day, or add an end date to see up to {MAX_RANGE_DAYS} days.</p>
        {showCalendar ? <div style={{ marginTop: '.75rem' }}><DayCalendar value={date} onPick={(picked) => { setDate(picked); setRangeEnd(''); }} /></div> : null}
      </div>
      {days.length && !days[0].residents.length ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>No residents are assigned to you.</strong><p className="muted">Your manager assigns residents to you.</p></div> : null}
      {days.length && days[0].residents.length ? (
        <div className="card" style={{ marginTop: '1rem' }}>
          <h3 style={{ marginTop: 0 }}>Your residents</h3>
          <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
            {days[0].residents.map(({ resident }) => <Link key={resident.id} className="btn small" href={`/care/residents/journey/?id=${resident.id}`}>{resident.name}{resident.roomName ? ` · ${resident.roomName}` : ''}</Link>)}
          </div>
        </div>
      ) : null}
      <div className="stack" style={{ marginTop: '1rem' }}>
        {days.map((day) => (
          <div key={day.date} className="stack">
            {days.length > 1 ? <h3 style={{ margin: '.5rem 0 0' }}>{formatDate(day.date)}</h3> : null}
            {day.residents.map(({ resident, activities }) => (
              <section key={resident.id} className="card">
                <div className="row between">
                  <div><h3 style={{ margin: 0 }}><Link href={`/care/residents/journey/?id=${resident.id}`}>{resident.name}</Link></h3><div className="cell-sub">{resident.reference}{resident.roomName ? ` · ${resident.roomName}` : ''}</div></div>
                  {canView ? <Link className="btn small" href={`/care/residents/journey/?id=${resident.id}`}>Care journey</Link> : null}
                </div>
                {!activities.length ? <p className="muted">Nothing is planned for this day.</p> : null}
                <ul className="timeline">
                  {activities.map((activity) => (
                    <li key={activity.id} className="row between">
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div className="cell-title">{activity.dueTime ? `${activity.dueTime} · ` : ''}{activity.title}</div>
                        <div className="cell-sub">{activity.recordedByName ? <><PersonLabel userId={activity.recordedById} name={activity.recordedByName} />{activity.note ? `: ${activity.note}` : ''}</> : activity.instructions}</div>
                      </div>
                      <div className="row"><StatusFrom map={ACTIVITY_STATE_TONES} value={activity.state} /><button type="button" className="btn small primary" onClick={() => setLogging({ activity, residentName: resident.name, residentId: resident.id, date: day.date })}>{activity.recordedByName ? 'Correct' : 'Record'}</button></div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ))}
      </div>
      {logging ? <LogActivityPanel {...logging} onClose={() => setLogging(null)} onSaved={load} /> : null}
    </>
  );
}
