'use client';

import { useCallback, useEffect, useState } from 'react';
import { SHIFT_REQUEST_KIND_LABELS, type AbsenceView, type RotaShiftView, type ShiftRequestView } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { REQUEST_STATUS_TONES } from '../../constants/rota';
import type { MyRequestsSectionProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { AbsencePanel } from './AbsencePanel';
import { AvailabilityPanel } from './AvailabilityPanel';
import { ShiftList } from './ShiftList';
import { ShiftRequestPanel } from './ShiftRequestPanel';

/** Leave, availability, open shifts and the person's own requests. */
export function MyRequestsSection({ refresh }: MyRequestsSectionProps) {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [absences, setAbsences] = useState<AbsenceView[]>([]);
  const [requests, setRequests] = useState<ShiftRequestView[]>([]);
  const [open, setOpen] = useState<RotaShiftView[]>([]);
  const [panel, setPanel] = useState<'leave' | 'availability' | null>(null);
  const [extra, setExtra] = useState<RotaShiftView | null>(null);

  const load = useCallback(() => {
    services.rotaStaffing.myAbsences({ limit: 10 }).then((result) => setAbsences(result.data)).catch(() => undefined);
    services.rotaStaffing.myRequests({ limit: 10 }).then((result) => setRequests(result.data)).catch(() => undefined);
    services.rotaStaffing.openShifts().then(setOpen).catch(() => undefined);
  }, []);
  useEffect(load, [load, refresh]);

  async function withdraw(id: string) {
    try {
      await services.rotaStaffing.cancelAbsence(id);
      load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <div className="stack" style={{ marginTop: '1rem' }}>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => setPanel('leave')}>Leave or sickness</button>
        <button type="button" className="btn" onClick={() => setPanel('availability')}>Give availability</button>
      </div>
      <section className="card">
        <h3 style={{ marginTop: 0 }}>My leave and absence</h3>
        {!absences.length ? <p className="muted">Nothing recorded.</p> : null}
        <ul className="timeline">
          {absences.map((row) => (
            <li key={row.id} className="row between">
              <div style={{ flex: 1, minWidth: 180 }}><div className="cell-title">{row.typeLabel}</div><div className="cell-sub">{formatDate(row.startsOn)} to {formatDate(row.endsOn)}{row.decisionNote ? ` · ${row.decisionNote}` : ''}</div></div>
              <div className="row"><StatusFrom map={REQUEST_STATUS_TONES} value={row.status} />{row.status === 'PENDING' ? <button type="button" className="btn small" onClick={() => withdraw(row.id)}>Withdraw</button> : null}</div>
            </li>
          ))}
        </ul>
      </section>
      {requests.length ? (
        <section className="card">
          <h3 style={{ marginTop: 0 }}>My shift requests</h3>
          <ul className="timeline">
            {requests.map((row) => (
              <li key={row.id} className="row between">
                <div style={{ flex: 1, minWidth: 180 }}><div className="cell-title">{SHIFT_REQUEST_KIND_LABELS[row.kind]}</div><div className="cell-sub">{formatDate(row.shift.shiftDate)} {row.shift.startTime}–{row.shift.endTime}{row.decisionNote ? ` · ${row.decisionNote}` : ''}</div></div>
                <StatusFrom map={REQUEST_STATUS_TONES} value={row.status} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {open.length ? <><h3>Open shifts</h3><ShiftList rows={open} showPerson={false} actionLabel="Ask for it" onOpen={setExtra} /></> : null}
      {panel === 'leave' ? <AbsencePanel careHomeId={careHomeId} forOthers={false} onClose={() => setPanel(null)} onSaved={load} /> : null}
      {panel === 'availability' ? <AvailabilityPanel careHomeId={careHomeId} onClose={() => setPanel(null)} onSaved={load} /> : null}
      {extra ? <ShiftRequestPanel shift={extra} kind="EXTRA" onClose={() => setExtra(null)} onSaved={load} /> : null}
    </div>
  );
}
