'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { CareDay, DueDose, CareHandoverView, RotaShiftView } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader, formatDate } from '@growthplug-care/shared-ui';
import { MyWeekSummary } from '../../../../components/rota/MyWeekSummary';
import { ShiftList } from '../../../../components/rota/ShiftList';
import { isoDay } from '../../../../lib/care-dates';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';

/** Everything a carer needs at the start of a shift: where they are rostered, what is waiting, and the quick actions. */
export default function MyWorkTodayPage() {
  const today = isoDay(new Date());
  const canCare = usePermission('clinical:create');
  const canMedicate = usePermission('medication:create');
  const [doses, setDoses] = useState<DueDose[]>([]);
  const [shifts, setShifts] = useState<RotaShiftView[]>([]);
  const [unread, setUnread] = useState<CareHandoverView[]>([]);
  const [formsDue, setFormsDue] = useState(0);
  const [day, setDay] = useState<CareDay | null>(null);
  const [tab, setTab] = useState<'today' | 'week'>('today');

  useEffect(() => {
    services.rota.myShifts({ from: today, to: today, limit: 20 }).then((result) => setShifts(result.data)).catch(() => setShifts([]));
    if (!canCare) return;
    services.rota.handovers({ unread: 'true', limit: 50 }).then((result) => setUnread(result.data)).catch(() => setUnread([]));
    services.careForms.staffForms.mine().then((rows) => setFormsDue(rows.filter((row) => row.state === 'DUE' || row.state === 'OVERDUE').length)).catch(() => setFormsDue(0));
    services.careDaily.myDay(today).then(setDay).catch(() => setDay(null));
  }, [today, canCare]);
  useEffect(() => {
    if (canMedicate) services.careMedication.due().then((result) => setDoses(result.doses.filter((dose) => dose.status === 'DUE' || dose.status === 'LATE' || dose.status === 'MISSED'))).catch(() => setDoses([]));
  }, [canMedicate]);

  const activities = day?.residents.flatMap((entry) => entry.activities) ?? [];
  const left = activities.filter((activity) => activity.state === 'DUE' || activity.state === 'OVERDUE').length;
  const overdue = activities.filter((activity) => activity.state === 'OVERDUE').length;
  return (
    <>
      <PageHeader title="My work today" subtitle={formatDate(today)} />
      <div className="seg" role="group" aria-label="Show">
        <button type="button" className={tab === 'today' ? 'on' : undefined} onClick={() => setTab('today')}>Today</button>
        <button type="button" className={tab === 'week' ? 'on' : undefined} onClick={() => setTab('week')}>My week</button>
      </div>
      {tab === 'today' ? <>
      {!shifts.length ? <div className="card" style={{ padding: '.75rem 1rem', marginBottom: '1rem' }}><strong>No shift rostered today</strong></div> : <ShiftList rows={shifts} showPerson={false} />}
      <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', margin: '0 0 1rem' }}>
        <Link href="/rota/clock/" className="btn primary">Clock in or out</Link>
        {canCare ? <Link href="/care/my-day/" className="btn">My activities</Link> : null}
        {canMedicate ? <Link href="/care/medication/round/" className="btn">Medication round</Link> : null}
        {canCare ? <Link href="/care/handover/" className="btn">Handovers</Link> : null}
        <Link href="/rota/my-schedule/" className="btn">My schedule</Link>
      </div>
      {canCare || canMedicate ? <h3 style={{ margin: '0 0 .5rem' }}>Waiting for you</h3> : null}
      <div className="grid kpis compact">
        {canCare ? <KpiCard label="Unread handovers" value={unread.length} tone={unread.length ? 'a' : 'g'} href="/care/handover/" /> : null}
        {canCare ? <KpiCard label="Activities left" value={left} tone={overdue ? 'r' : 'g'} detail={overdue ? `${overdue} overdue` : undefined} href="/care/my-day/" /> : null}
        {canMedicate ? <KpiCard label="Medicines due" value={doses.length} tone={doses.some((dose) => dose.status === 'MISSED') ? 'r' : doses.length ? 'a' : 'g'} detail={doses.some((dose) => dose.status !== 'DUE') ? `${doses.filter((dose) => dose.status !== 'DUE').length} late or missed` : undefined} href="/care/medication/round/" /> : null}
        {canCare ? <KpiCard label="Forms to fill in" value={formsDue} tone={formsDue ? 'a' : 'g'} href="/care/forms/staff/" /> : null}
      </div>
      </> : <MyWeekSummary today={today} />}
    </>
  );
}
