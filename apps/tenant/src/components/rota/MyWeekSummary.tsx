'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { AbsenceView, RotaShiftView, TimesheetView } from '@growthplug-care/shared-types';
import { KpiCard, formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { rotaRange } from '../../lib/rota-range';

const hoursOf = (minutes: number) => Math.round((minutes / 60) * 10) / 10;
const rosteredHours = (shifts: RotaShiftView[]) => shifts.reduce((total, row) => total + (Date.parse(row.endAt) - Date.parse(row.startAt)) / 3_600_000 - row.breakMinutes / 60, 0);

/** This week at a glance for the person: the shifts coming up, hours worked and signed off, and leave still waiting. */
export function MyWeekSummary({ today }: { today: string }) {
  const { from, to } = rotaRange('week', today);
  const [shifts, setShifts] = useState<RotaShiftView[]>([]);
  const [sheets, setSheets] = useState<TimesheetView[]>([]);
  const [leave, setLeave] = useState<AbsenceView[]>([]);

  useEffect(() => {
    services.rota.myShifts({ from, to, limit: 100 }).then((result) => setShifts(result.data)).catch(() => setShifts([]));
    services.timesheets.mine({ limit: 50 }).then((result) => setSheets(result.data.filter((row) => row.workDate >= from && row.workDate <= to))).catch(() => setSheets([]));
    services.rotaStaffing.myAbsences({ limit: 20 }).then((result) => setLeave(result.data.filter((row) => row.status === 'PENDING'))).catch(() => setLeave([]));
  }, [from, to]);

  const worked = sheets.reduce((total, row) => total + row.actualMinutes, 0);
  const approved = sheets.filter((row) => row.status === 'APPROVED').reduce((total, row) => total + row.actualMinutes, 0);
  const upcoming = shifts.filter((row) => row.shiftDate >= today).slice(0, 7);
  return (
    <div style={{ marginTop: '1rem' }}>
      <h3 style={{ margin: '0 0 .5rem' }}>My week</h3>
      <div className="grid kpis compact">
        <KpiCard label="Hours rostered" value={Math.round(rosteredHours(shifts) * 10) / 10} detail={`${formatDate(from)} to ${formatDate(to)}`} href="/rota/my-schedule/" />
        <KpiCard label="Hours worked" value={hoursOf(worked)} detail={`${hoursOf(approved)} approved by your manager`} href="/rota/my-timesheets/" />
        <KpiCard label="Leave waiting" value={leave.length} tone={leave.length ? 'a' : 'g'} detail={leave.length ? 'Not approved yet' : 'Nothing waiting'} href="/rota/my-schedule/" />
      </div>
      {upcoming.length ? (
        <div className="card" style={{ marginTop: '.75rem' }}>
          <strong>Coming up</strong>
          {upcoming.map((row) => <div key={row.id} className="small-text" style={{ padding: '.2rem 0' }}>{formatDate(row.shiftDate)} · {row.startTime}–{row.endTime}{row.careHomeName ? ` · ${row.careHomeName}` : ''}</div>)}
          <Link href="/rota/my-schedule/" className="small-text">See the full schedule</Link>
        </div>
      ) : null}
    </div>
  );
}
