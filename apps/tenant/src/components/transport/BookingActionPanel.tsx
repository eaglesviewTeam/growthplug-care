'use client';

import { useState } from 'react';
import { SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { TransportBookingDetail } from '@growthplug-care/shared-types';
import type { BookingActionMode } from '../../interfaces/transport.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

const COPY: Record<BookingActionMode, { title: string; button: string; done: string }> = {
  start: { title: 'Start the trip', button: 'Start the trip', done: 'Trip started. Drive safely.' },
  complete: { title: 'Finish the trip', button: 'Finish the trip', done: 'Trip completed.' },
  cancel: { title: 'Cancel the trip', button: 'Cancel the trip', done: 'Trip cancelled.' },
};

/** Starting and finishing record the mileage; cancelling needs a reason so everyone knows why. */
export function BookingActionPanel({ mode, booking, onClose, onDone }: { mode: BookingActionMode; booking: TransportBookingDetail; onClose: () => void; onDone: (booking: TransportBookingDetail) => void }) {
  const [mileage, setMileage] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (mode === 'cancel' && reason.trim().length < 3) return toast('Say why the trip is being cancelled.', 'error');
    setBusy(true);
    try {
      const value = mileage ? Number(mileage) : undefined;
      const updated =
        mode === 'start' ? await services.transport.startBooking(booking.id, { mileageStart: value })
        : mode === 'complete' ? await services.transport.completeBooking(booking.id, { mileageEnd: value, notes: notes.trim() || undefined })
        : await services.transport.cancelBooking(booking.id, reason.trim());
      toast(COPY[mode].done);
      onDone(updated);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={COPY[mode].title}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Back</button><button type="button" className={`btn ${mode === 'cancel' ? 'danger' : 'primary'}`} onClick={save} disabled={busy}>{busy ? 'Saving…' : COPY[mode].button}</button></>}
    >
      <p style={{ marginTop: 0 }}><strong>{booking.purpose}</strong> to {booking.destination}</p>
      {mode === 'start' ? <TextField label="Mileage at the start (optional)" type="number" value={mileage} onChange={setMileage} hint="Read it from the dashboard." /> : null}
      {mode === 'complete' ? (
        <>
          <TextField label="Mileage at the end (optional)" type="number" value={mileage} onChange={setMileage} hint={booking.mileageStart != null ? `Started at ${booking.mileageStart}.` : undefined} />
          <TextAreaField label="Anything to report? (optional)" value={notes} onChange={setNotes} rows={3} hint="Damage, delays or anything the next driver should know." />
        </>
      ) : null}
      {mode === 'cancel' ? <TextAreaField label="Why is it being cancelled?" value={reason} onChange={setReason} rows={3} required /> : null}
    </SideSlider>
  );
}
