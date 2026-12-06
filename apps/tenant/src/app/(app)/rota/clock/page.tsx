'use client';

import { useCallback, useEffect, useState } from 'react';
import { ROTA_SHIFT_TYPE_LABELS, type ClockState } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { CorrectionPanel } from '../../../../components/rota/CorrectionPanel';
import { RotaTabs } from '../../../../components/rota/RotaTabs';
import { ATTENDANCE_STATUS_TONES } from '../../../../constants/rota';
import { services } from '../../../../lib/api';
import { clockTime, clockingDetails, hoursText } from '../../../../lib/clocking';
import { messageOf } from '../../../../lib/validation';

export default function ClockPage() {
  const [state, setState] = useState<ClockState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [correcting, setCorrecting] = useState(false);

  const load = useCallback(() => {
    services.attendance.me().then(setState).catch((failure) => setError(messageOf(failure)));
  }, []);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
      load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    } finally {
      setBusy(false);
    }
  }

  const current = state?.current;
  const id = current?.shift.id ?? '';
  const onBreak = !!current?.breaks.some((entry) => !entry.endAt);

  return (
    <>
      <PageHeader title="Clock in and out" subtitle={state?.checksLocation ? 'This home checks that you are on site. Your position is checked, not stored.' : undefined} />
      <RotaTabs />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {state && !current ? <div className="card empty"><strong>No shift to clock in for right now</strong></div> : null}
      {current ? (
        <div className="card">
          <div className="row between"><h3 style={{ margin: 0 }}>{formatDate(current.shift.shiftDate)} · {current.shift.startTime}–{current.shift.endTime}</h3><StatusFrom map={ATTENDANCE_STATUS_TONES} value={current.status} /></div>
          <p className="muted">{[ROTA_SHIFT_TYPE_LABELS[current.shift.shiftType], current.shift.careHomeName, current.shift.departmentName].filter(Boolean).join(' · ')}</p>
          {current.shift.notes ? <p style={{ whiteSpace: 'pre-wrap' }}>{current.shift.notes}</p> : null}
          <p>In {clockTime(current.clockInAt)} · Out {clockTime(current.clockOutAt)} · Breaks {hoursText(current.breakMinutes)} · Worked {hoursText(current.workedMinutes)}</p>
          <div className="row">
            {!current.clockInAt ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(async () => services.attendance.clockIn(id, await clockingDetails(!!state?.checksLocation)), 'Clocked in.')}>Clock in</button> : null}
            {current.clockInAt && !current.clockOutAt ? (
              <>
                <button type="button" className="btn" disabled={busy} onClick={() => run(() => (onBreak ? services.attendance.endBreak(id) : services.attendance.startBreak(id)), onBreak ? 'Break ended.' : 'Break started.')}>{onBreak ? 'End break' : 'Start break'}</button>
                <button type="button" className="btn primary" disabled={busy} onClick={() => run(async () => services.attendance.clockOut(id, await clockingDetails(!!state?.checksLocation)), 'Clocked out.')}>Clock out</button>
              </>
            ) : null}
            <button type="button" className="btn" onClick={() => setCorrecting(true)}>Something is wrong</button>
          </div>
        </div>
      ) : null}
      {correcting && current ? <CorrectionPanel attendance={current} byManager={false} onClose={() => setCorrecting(false)} onSaved={load} /> : null}
    </>
  );
}
