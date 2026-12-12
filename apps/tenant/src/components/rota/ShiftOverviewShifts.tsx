import type { RotaOverviewShift } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import type { ShiftOverviewShiftsProps } from '../../interfaces/shift-overview.interface';

const timeOf = (value: string | null) => (value ? new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '–');

function Row({ shift }: { shift: RotaOverviewShift }) {
  return (
    <tr>
      <td>{formatDate(shift.shiftDate)}</td>
      <td>{shift.startTime}–{shift.endTime}<div className="cell-sub">{shift.careHomeName}</div></td>
      <td>{shift.staffName ?? <span className="badge r">Nobody yet</span>}{shift.staffRequired > 1 ? <div className="cell-sub">{shift.staffRequired} people needed</div> : null}</td>
      <td>{shift.role ?? '–'}</td>
      <td>{timeOf(shift.clockInAt)}</td>
      <td>{timeOf(shift.clockOutAt)}</td>
    </tr>
  );
}

/** The shifts in the period, as a list with check-in times or as a calendar of days. */
export function ShiftOverviewShifts({ shifts, layout }: ShiftOverviewShiftsProps) {
  if (layout === 'calendar') {
    const days = [...new Set(shifts.map((shift) => shift.shiftDate))].sort();
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '.75rem', marginTop: '1rem' }}>
        {days.length ? days.map((day) => (
          <div key={day} className="card">
            <strong>{formatDate(day)}</strong>
            {shifts.filter((shift) => shift.shiftDate === day).map((shift) => (
              <div key={shift.id} className="small-text" style={{ marginTop: '.5rem' }}>
                <strong>{shift.startTime}–{shift.endTime}</strong> · {shift.staffName ?? 'Nobody yet'}
                <div className="cell-sub">{shift.careHomeName}{shift.clockInAt ? ` · in ${timeOf(shift.clockInAt)}` : ''}</div>
              </div>
            ))}
          </div>
        )) : <div className="card empty">No shifts in this period.</div>}
      </div>
    );
  }
  return (
    <div className="card flush" style={{ marginTop: '1rem', overflowX: 'auto' }}>
      <table className="table">
        <thead><tr><th>Date</th><th>Shift</th><th>Who</th><th>Role</th><th>Checked in</th><th>Checked out</th></tr></thead>
        <tbody>{shifts.length ? shifts.map((shift) => <Row key={shift.id} shift={shift} />) : <tr><td colSpan={6} className="muted">No shifts in this period.</td></tr>}</tbody>
      </table>
    </div>
  );
}
