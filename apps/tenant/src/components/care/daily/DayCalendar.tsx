'use client';

import { useState } from 'react';
import { WEEKDAY_LABELS } from '../../../constants/care-dates';
import { isoDay, monthGrid } from '../../../lib/care-dates';

/** A month to pick a day from. The day chosen is highlighted, and today is marked. */
export function DayCalendar({ value, onPick }: { value: string; onPick: (day: string) => void }) {
  const start = new Date(`${value || isoDay(new Date())}T12:00:00`);
  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const today = isoDay(new Date());
  const shift = (amount: number) => {
    const next = new Date(year, month + amount, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  };
  return (
    <div className="day-calendar">
      <div className="row between" style={{ marginBottom: '.4rem' }}>
        <button type="button" className="btn small" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
        <strong>{new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" className="btn small" aria-label="Next month" onClick={() => shift(1)}>›</button>
      </div>
      <table>
        <thead><tr>{WEEKDAY_LABELS.map((label) => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>
          {monthGrid(year, month).map((week, row) => (
            <tr key={row}>
              {week.map((day, column) => (
                <td key={column}>
                  {day ? <button type="button" className={`${day === value ? 'on' : ''}${day === today ? ' today' : ''}`} aria-pressed={day === value} onClick={() => onPick(day)}>{Number(day.slice(8))}</button> : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
