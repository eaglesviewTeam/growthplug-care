'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { APPOINTMENT_KIND_OPTIONS } from '../../../constants/resident-health';
import type { AppointmentPanelProps } from '../../../interfaces/resident-health.interface';
import { services } from '../../../lib/api';
import { useResidentOptions } from '../../../lib/useResidentOptions';
import { messageOf } from '../../../lib/validation';

/** Add an appointment for a resident. */
export function AppointmentPanel({ careHomeId, onClose, onSaved }: AppointmentPanelProps) {
  const residents = useResidentOptions(careHomeId);
  const [residentId, setResidentId] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('GP');
  const [startsAt, setStartsAt] = useState('');
  const [location, setLocation] = useState('');
  const [withWhom, setWithWhom] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careHealth.addAppointment({ residentId, title, kind, startsAt: new Date(startsAt).toISOString(), location: location || undefined, withWhom: withWhom || undefined, notes: notes || undefined });
      toast('Appointment added.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Add an appointment" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !residentId || !title.trim() || !startsAt}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="Resident" value={residentId} onChange={setResidentId} options={residents.map((row) => ({ value: row.id, label: `${row.name} (${row.careHomeName})` }))} placeholder="Choose a resident" required />
        <TextField label="What is it for" value={title} onChange={setTitle} required />
        <SelectField label="Kind" value={kind} onChange={setKind} options={APPOINTMENT_KIND_OPTIONS} />
        <TextField label="Date and time" type="datetime-local" value={startsAt} onChange={setStartsAt} required />
        <TextField label="Where" value={location} onChange={setLocation} />
        <TextField label="Who they are seeing" value={withWhom} onChange={setWithWhom} />
        <TextAreaField label="Notes (optional)" value={notes} onChange={setNotes} rows={3} />
      </div>
    </SideSlider>
  );
}
