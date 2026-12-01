'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { TransportBookingSummary } from '@growthplug-care/shared-types';
import { CheckboxField, Paginator, Select, StatusFrom, TextField, usePaginatedList } from '@growthplug-care/shared-ui';
import { BOOKING_STATUS_OPTIONS, BOOKING_STATUS_TONES } from '../../constants/transport';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';
import { ConflictList } from './ConflictList';

const DAY = 86_400_000;
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function mondayOf(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** "5 Dec 2026", "5 Dec 2026 to 12 Dec 2026", or "Up to 12 Dec 2026" for a range with one end open. */
const dayText = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const rangeText = (from: string, to: string) => (from && to ? `${dayText(from)} to ${dayText(to)}` : from ? `From ${dayText(from)}` : `Up to ${dayText(to)}`);

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayHeading = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** A week at a time, grouped by day. Problems with a trip show right under it, in words. */
export function BookingsTab({ reloadKey }: { reloadKey: number }) {
  const router = useRouter();
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const homes = useCareHomeStore((state) => state.homes);
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const [everyOpen, setEveryOpen] = useState(false);
  // A date range the person picks themselves. When either date is set it replaces the week.
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const customDates = !!(from || to);
  const weekEnd = new Date(weekStart.getTime() + 6 * DAY);
  const filters = useMemo(
    () => ({
      careHomeId: careHomeContext,
      status,
      mine: mine ? 'true' : '',
      limit: '100',
      ...(everyOpen ? { open: 'true' } : customDates ? { startDate: from, endDate: to } : { startDate: dateKey(weekStart), endDate: dateKey(weekEnd) }),
      reloadKey: String(reloadKey),
    }),
    [careHomeContext, status, mine, everyOpen, customDates, from, to, weekStart, weekEnd, reloadKey],
  );
  const list = usePaginatedList<TransportBookingSummary>((query) => services.transport.bookings(query), filters);

  const days = useMemo(() => {
    const groups = new Map<string, TransportBookingSummary[]>();
    for (const booking of list.rows) {
      const key = dateKey(new Date(booking.departAt));
      groups.set(key, [...(groups.get(key) ?? []), booking]);
    }
    return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right));
  }, [list.rows]);

  const homeName = careHomeContext ? homes.find((home) => home.id === careHomeContext)?.name : '';
  const noTripsText = `No trips ${everyOpen ? 'to show' : customDates ? 'in these dates' : 'this week'}${homeName ? ` at ${homeName}` : ''}`;
  const shift = (weeks: number) => setWeekStart(new Date(weekStart.getTime() + weeks * 7 * DAY));

  return (
    <div className="stack">
      <div className="card">
        <div className="row between">
          {everyOpen ? <strong>Every request and trip still to happen</strong> : customDates ? <strong>{rangeText(from, to)}</strong> : (
            <div className="row">
              <button type="button" className="btn" onClick={() => shift(-1)} aria-label="Previous week">← Earlier</button>
              <strong>{weekStart.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} to {weekEnd.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
              <button type="button" className="btn" onClick={() => shift(1)} aria-label="Next week">Later →</button>
              <button type="button" className="btn ghost" onClick={() => setWeekStart(mondayOf(new Date()))}>This week</button>
            </div>
          )}
          <div className="row">
            <Select aria-label="Show trips that are" value={status} onChange={(event) => setStatus(event.target.value)} style={{ width: 'auto' }}>
              <option value="">Every state</option>
              {BOOKING_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
            <CheckboxField label="Only mine" checked={mine} onChange={setMine} />
            <CheckboxField label="Every open request" checked={everyOpen} onChange={setEveryOpen} />
          </div>
        </div>
        {everyOpen ? null : (
          <div className="row" style={{ alignItems: 'flex-end', marginTop: '.8rem' }}>
            <div style={{ minWidth: 170 }}><TextField label="From" type="date" value={from} onChange={setFrom} hint={from && to && from > to ? 'The start is after the end.' : undefined} /></div>
            <div style={{ minWidth: 170 }}><TextField label="To" type="date" value={to} onChange={setTo} /></div>
            {customDates ? <button type="button" className="btn ghost" style={{ marginBottom: '.9rem' }} onClick={() => { setFrom(''); setTo(''); }}>Back to the week</button> : null}
          </div>
        )}
      </div>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {list.loading && !list.rows.length ? <div className="skeleton" style={{ height: 160 }} aria-busy="true" /> : null}
      {!list.loading && !days.length ? <div className="card empty"><strong>{noTripsText}</strong><p>Use “Request a trip” to book transport.</p></div> : null}
      {days.map(([key, bookings]) => (
        <section key={key} aria-label={dayHeading(key)}>
          <h3 style={{ margin: '0 0 .5rem' }}>{dayHeading(key)}</h3>
          <div className="stack" style={{ gap: '.6rem' }}>
            {bookings.map((booking) => (
              <div key={booking.id} className="card" style={{ cursor: 'pointer' }} role="link" tabIndex={0} onClick={() => router.push(`/transport/bookings/detail/?id=${booking.id}`)} onKeyDown={(event) => { if (event.key === 'Enter') router.push(`/transport/bookings/detail/?id=${booking.id}`); }}>
                <div className="row between">
                  <div>
                    <div className="cell-title" style={{ fontSize: '1.05rem' }}>{timeOf(booking.departAt)}{booking.returnAt ? ` – ${timeOf(booking.returnAt)}` : ''} · {booking.purpose}</div>
                    <div className="cell-sub">To {booking.destination} · {booking.careHomeName} · {booking.reference}</div>
                  </div>
                  <StatusFrom map={BOOKING_STATUS_TONES} value={booking.status} />
                </div>
                <div className="cell-sub" style={{ marginTop: '.4rem' }}>
                  {booking.vehicleRegistration ?? 'No vehicle yet'} · {booking.driverName ?? 'No driver yet'} · {booking.passengerCount} passenger{booking.passengerCount === 1 ? '' : 's'}
                  {booking.wheelchairCount ? `, ${booking.wheelchairCount} wheelchair` : ''}{booking.residentCount ? `, ${booking.residentCount} resident${booking.residentCount === 1 ? '' : 's'}` : ''} · asked by {booking.requestedByName}
                </div>
                <ConflictList conflicts={booking.conflicts} />
              </div>
            ))}
          </div>
        </section>
      ))}
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}
