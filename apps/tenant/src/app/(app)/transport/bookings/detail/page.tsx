'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, TransportBookingDetail } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { BookingActionPanel } from '../../../../../components/transport/BookingActionPanel';
import { ConfirmBookingPanel } from '../../../../../components/transport/ConfirmBookingPanel';
import { ConflictList } from '../../../../../components/transport/ConflictList';
import { BOOKING_STATUS_TONES } from '../../../../../constants/transport';
import type { BookingActionMode } from '../../../../../interfaces/transport.interface';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [booking, setBooking] = useState<TransportBookingDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [action, setAction] = useState<BookingActionMode | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    services.transport.booking(id).then(setBooking).catch((error) => setProblem(messageOf(error)));
    services.transport.bookingActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.transport.commentOnBooking(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/transport/">Back to transport</Link></p></div>;
  if (!booking) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = booking;
  const updated = (next: TransportBookingDetail) => {
    setBooking(next);
    services.transport.bookingActivity(id).then(setComments).catch(() => undefined);
  };

  return (
    <>
      <PageHeader
        title={`${booking.purpose}`}
        subtitle={`${booking.reference} · ${booking.careHomeName}`}
        actions={
          <>
            <Link href="/transport/" className="btn">Back</Link>
            {permissions.canCancel ? <button type="button" className="btn danger" onClick={() => setAction('cancel')}>Cancel the trip</button> : null}
            {permissions.canConfirm ? <button type="button" className="btn primary" onClick={() => setConfirming(true)}>{booking.status === 'CONFIRMED' ? 'Change vehicle or driver' : 'Confirm the trip'}</button> : null}
            {permissions.canStart ? <button type="button" className="btn primary" onClick={() => setAction('start')}>Start the trip</button> : null}
            {permissions.canComplete ? <button type="button" className="btn primary" onClick={() => setAction('complete')}>Finish the trip</button> : null}
          </>
        }
      />
      <ConflictList conflicts={booking.conflicts} />
      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">State</div><StatusFrom map={BOOKING_STATUS_TONES} value={booking.status} /></div>
              <div><div className="muted small-text">Leaving</div><strong>{formatDateTime(booking.departAt)}</strong></div>
              <div><div className="muted small-text">Back by</div><strong>{booking.returnAt ? formatDateTime(booking.returnAt) : 'Not given'}</strong></div>
              <div><div className="muted small-text">Going to</div><strong>{booking.destination}</strong></div>
              <div><div className="muted small-text">Vehicle</div><strong>{booking.vehicleId ? <Link href={`/transport/detail/?id=${booking.vehicleId}`}>{booking.vehicleRegistration}</Link> : 'Not yet allocated'}</strong></div>
              <div><div className="muted small-text">Driver</div><strong>{booking.driverName ?? 'Not yet allocated'}</strong></div>
              <div><div className="muted small-text">Asked by</div><strong>{booking.requestedByName}</strong></div>
              <div><div className="muted small-text">People travelling</div><strong>{booking.passengerCount}{booking.wheelchairCount ? ` (${booking.wheelchairCount} wheelchair)` : ''}</strong></div>
              {booking.mileageStart != null || booking.mileageEnd != null ? <div><div className="muted small-text">Mileage</div><strong>{booking.mileageStart ?? '?'} to {booking.mileageEnd ?? '?'}</strong></div> : null}
            </div>
          </div>
          {booking.residentCount ? (
            <div className="card">
              <h3>Residents travelling</h3>
              {booking.residents ? (
                <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{booking.residents.map((resident) => <li key={resident.id}>{resident.name}</li>)}</ul>
              ) : (
                <p style={{ margin: 0 }}>{booking.residentCount} resident{booking.residentCount === 1 ? ' is' : 's are'} travelling. Names are only shown to people who can see resident records.</p>
              )}
            </div>
          ) : null}
          {booking.notes ? <div className="card"><h3>Notes for the driver</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{booking.notes}</p></div> : null}
        </div>
        <div className="card">
          <h3>History</h3>
          {!comments.length ? <p className="muted" style={{ margin: 0 }}>Nothing yet.</p> : null}
          <ul className="timeline">
            {comments.map((entry) => (
              <li key={`${entry.createdAt}-${entry.body}`}>
                <time>{formatDateTime(entry.createdAt)}</time>
                <div><strong>{entry.authorName}</strong><div style={{ whiteSpace: 'pre-wrap' }}>{entry.body}</div></div>
              </li>
            ))}
          </ul>
          <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
          <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Add note</button>
        </div>
      </div>
      {confirming ? <ConfirmBookingPanel booking={booking} onClose={() => setConfirming(false)} onConfirmed={updated} /> : null}
      {action ? <BookingActionPanel mode={action} booking={booking} onClose={() => setAction(null)} onDone={updated} /> : null}
    </>
  );
}

export default function BookingDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
