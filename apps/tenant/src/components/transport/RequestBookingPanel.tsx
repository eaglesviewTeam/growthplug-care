'use client';

import { useEffect, useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ResidentSummary, TransportBookingDetail } from '@growthplug-care/shared-types';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { DateTimeField, defaultDeparture, toIsoFromLocal } from './DateTimeField';

interface RequestBookingPanelProps {
  onClose: () => void;
  onRequested: (booking: TransportBookingDetail) => void;
}

/** Asks for a trip. Nothing is held until someone confirms it with a vehicle and a driver. */
export function RequestBookingPanel({ onClose, onRequested }: RequestBookingPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({ careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), purpose: '', destination: '', departAt: defaultDeparture(), returnAt: '', passengerCount: '1', wheelchairCount: '0', notes: '' });
  const [residents, setResidents] = useState<ResidentSummary[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const canSeeResidents = usePermission('resident:view', form.careHomeId || undefined);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    setChosen([]);
    setResidents([]);
    if (!form.careHomeId || !canSeeResidents) return;
    services.residents
      .list({ careHomeId: form.careHomeId, limit: 100 })
      .then((result) => setResidents(result.data.filter((resident) => resident.status === 'ADMITTED' && resident.careHomeId === form.careHomeId)))
      .catch(() => undefined);
  }, [form.careHomeId, canSeeResidents]);

  function toggle(id: string, on: boolean) {
    const next = on ? [...chosen, id] : chosen.filter((value) => value !== id);
    setChosen(next);
    // Every resident is a passenger, so the passenger number never falls below the number chosen.
    if (next.length > Number(form.passengerCount)) set('passengerCount')(String(next.length));
  }

  async function save() {
    const found = validateFields(form, { careHomeId: [rules.required('The care home')], purpose: [rules.minLength(3, 'What the trip is for')], destination: [rules.minLength(2, 'The destination')], departAt: [rules.required('The departure time')] });
    const passengers = Number(form.passengerCount);
    if (!Number.isInteger(passengers) || passengers < 1) found['passengerCount'] = 'Enter how many people are travelling.';
    if (form.returnAt && form.departAt && new Date(form.returnAt) <= new Date(form.departAt)) found['returnAt'] = 'The return time must be after the departure time.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const booking = await services.transport.requestBooking({
        careHomeId: form.careHomeId,
        purpose: form.purpose.trim(),
        destination: form.destination.trim(),
        departAt: toIsoFromLocal(form.departAt),
        returnAt: form.returnAt ? toIsoFromLocal(form.returnAt) : undefined,
        passengerCount: passengers,
        wheelchairCount: Number(form.wheelchairCount) || 0,
        residentIds: chosen.length ? chosen : undefined,
        notes: form.notes.trim() || undefined,
      });
      toast(`Request ${booking.reference} sent. You will be told when it is confirmed.`);
      onRequested(booking);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Request a trip"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Sending…' : 'Send the request'}</button></>}
    >
      <SelectField label="Which home is the trip from?" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
      <TextField label="What is the trip for?" value={form.purpose} onChange={set('purpose')} error={errors['purpose']} placeholder="e.g. Hospital appointment" required />
      <TextField label="Where to?" value={form.destination} onChange={set('destination')} error={errors['destination']} required />
      <div className="form-grid">
        <DateTimeField label="Leaving at" value={form.departAt} onChange={set('departAt')} error={errors['departAt']} required />
        <DateTimeField label="Back by (optional)" value={form.returnAt} onChange={set('returnAt')} error={errors['returnAt']} hint="Without this we assume four hours." />
      </div>
      <div className="form-grid">
        <TextField label="How many people are travelling?" type="number" value={form.passengerCount} onChange={set('passengerCount')} error={errors['passengerCount']} hint="Not counting the driver." required />
        <TextField label="How many use a wheelchair?" type="number" value={form.wheelchairCount} onChange={set('wheelchairCount')} />
      </div>
      {canSeeResidents && residents.length ? (
        <fieldset className="card" style={{ margin: '0 0 1rem' }}>
          <legend className="small-text muted">Residents travelling (optional)</legend>
          {residents.map((resident) => <CheckboxField key={resident.id} label={resident.displayName} checked={chosen.includes(resident.id)} onChange={(on) => toggle(resident.id, on)} />)}
        </fieldset>
      ) : null}
      <TextAreaField label="Anything the driver should know?" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
