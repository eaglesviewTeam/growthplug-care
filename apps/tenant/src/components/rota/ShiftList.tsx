'use client';

import { StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { ROTA_SHIFT_TYPE_LABELS } from '@growthplug-care/shared-types';
import { SHIFT_STATUS_TONES } from '../../constants/rota';
import type { ShiftListProps } from '../../interfaces/rota.interface';

/** Shifts grouped by day, which reads the same on a phone and a desk screen. */
export function ShiftList({ rows, showPerson, onOpen, actionLabel = 'Change' }: ShiftListProps) {
  const dates = [...new Set(rows.map((row) => row.shiftDate))];
  return (
    <div className="stack">
      {dates.map((date) => (
        <section key={date} className="card">
          <h3 style={{ marginTop: 0 }}>{formatDate(date)}</h3>
          <ul className="timeline">
            {rows.filter((row) => row.shiftDate === date).map((row) => (
              <li key={row.id} className="row between">
                <div style={{ flex: 1, minWidth: 180 }}>
                  <div className="cell-title">{row.startTime}–{row.endTime} · {ROTA_SHIFT_TYPE_LABELS[row.shiftType]}{showPerson ? ` · ${row.userName ?? 'Unfilled'}` : ''}</div>
                  <div className="cell-sub">{[row.careHomeName, row.departmentName, `${row.breakMinutes} min break`, row.requiredSkills.join(', '), row.residentIds.length ? `${row.residentIds.length} residents` : '', row.notes].filter(Boolean).join(' · ')}</div>
                </div>
                <div className="row">
                  {showPerson && !row.userName && row.status !== 'CANCELLED' ? <span className="badge r">Unfilled</span> : null}
                  <StatusFrom map={SHIFT_STATUS_TONES} value={row.status} />
                  {onOpen && row.status !== 'CANCELLED' ? <button type="button" className="btn small" onClick={() => onOpen(row)}>{actionLabel}</button> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
