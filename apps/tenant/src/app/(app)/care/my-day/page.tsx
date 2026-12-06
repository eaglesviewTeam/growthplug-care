'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { CareActivityToday, CareDay } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextField, formatDate } from '@growthplug-care/shared-ui';
import { CareTabs } from '../../../../components/care/CareTabs';
import { LogActivityPanel } from '../../../../components/care/daily/LogActivityPanel';
import { ACTIVITY_STATE_TONES } from '../../../../constants/care-daily';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

export default function MyDayPage() {
  const canView = usePermission('clinical:view');
  const [date, setDate] = useState('');
  const [day, setDay] = useState<CareDay | null>(null);
  const [error, setError] = useState('');
  const [logging, setLogging] = useState<{ activity: CareActivityToday; residentName: string; residentId: string } | null>(null);

  const load = useCallback(() => {
    services.careDaily.myDay(date || undefined).then(setDay).catch((failure) => setError(messageOf(failure)));
  }, [date]);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader title="My residents" subtitle={day ? `Care planned for ${formatDate(day.date)}` : 'Your residents and today’s care'} />
      <CareTabs />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="card"><TextField label="Day (today if left blank)" type="date" value={date} onChange={setDate} /></div>
      {day && !day.residents.length ? <div className="card empty" style={{ marginTop: '1rem' }}><strong>No residents are assigned to you.</strong><p className="muted">Your manager assigns residents to you.</p></div> : null}
      <div className="stack" style={{ marginTop: '1rem' }}>
        {day?.residents.map(({ resident, activities }) => (
          <section key={resident.id} className="card">
            <div className="row between">
              <div><h3 style={{ margin: 0 }}>{resident.name}</h3><div className="cell-sub">{resident.reference}{resident.roomName ? ` · ${resident.roomName}` : ''}</div></div>
              {canView ? <Link className="btn small" href={`/care/residents/journey/?id=${resident.id}`}>Care journey</Link> : null}
            </div>
            {!activities.length ? <p className="muted">Nothing is planned for this day.</p> : null}
            <ul className="timeline">
              {activities.map((activity) => (
                <li key={activity.id} className="row between">
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <div className="cell-title">{activity.dueTime ? `${activity.dueTime} · ` : ''}{activity.title}</div>
                    <div className="cell-sub">{activity.recordedByName ? `${activity.recordedByName}${activity.note ? `: ${activity.note}` : ''}` : activity.instructions}</div>
                  </div>
                  <div className="row"><StatusFrom map={ACTIVITY_STATE_TONES} value={activity.state} /><button type="button" className="btn small primary" onClick={() => setLogging({ activity, residentName: resident.name, residentId: resident.id })}>{activity.recordedByName ? 'Correct' : 'Record'}</button></div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {logging && day ? <LogActivityPanel {...logging} date={day.date} onClose={() => setLogging(null)} onSaved={load} /> : null}
    </>
  );
}
