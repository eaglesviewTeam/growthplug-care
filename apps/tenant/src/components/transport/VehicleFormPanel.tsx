'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { VehicleDetail, VehicleSummary } from '@growthplug-care/shared-types';
import { VEHICLE_DATE_FIELDS, VEHICLE_STATUS_OPTIONS, VEHICLE_TYPE_OPTIONS } from '../../constants/transport';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface VehicleFormPanelProps {
  vehicle?: VehicleSummary;
  onClose: () => void;
  onSaved: (vehicle: VehicleDetail) => void;
}

const dateInput = (value: string | null | undefined) => (value ? value.slice(0, 10) : '');
const iso = (value: string) => (value ? new Date(`${value}T12:00:00Z`).toISOString() : undefined);

/** Adds a vehicle or updates its papers. The dates drive the reminders and decide whether it can be booked. */
export function VehicleFormPanel({ vehicle, onClose, onSaved }: VehicleFormPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({
    careHomeId: vehicle?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')),
    registration: vehicle?.registration ?? '',
    make: vehicle?.make ?? '',
    modelName: vehicle?.modelName ?? '',
    vehicleType: vehicle?.vehicleType ?? 'Minibus',
    seats: String(vehicle?.seats ?? ''),
    wheelchairSpaces: String(vehicle?.wheelchairSpaces ?? 0),
    status: vehicle?.status ?? 'IN_SERVICE',
    motDue: dateInput(vehicle?.documents.mot.dueDate),
    taxDue: dateInput(vehicle?.documents.tax.dueDate),
    insuranceExpiry: dateInput(vehicle?.documents.insurance.dueDate),
    serviceDue: dateInput(vehicle?.documents.service.dueDate),
    mileage: vehicle?.mileage != null ? String(vehicle.mileage) : '',
    notes: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, { careHomeId: [rules.required('The care home')], registration: [rules.minLength(2, 'The registration')] });
    const seats = Number(form.seats);
    if (!Number.isInteger(seats) || seats < 1) found['seats'] = 'Enter how many seats it has.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = {
        registration: form.registration.trim(),
        make: form.make.trim() || undefined,
        modelName: form.modelName.trim() || undefined,
        vehicleType: form.vehicleType,
        seats,
        wheelchairSpaces: Number(form.wheelchairSpaces) || 0,
        motDue: iso(form.motDue),
        taxDue: iso(form.taxDue),
        insuranceExpiry: iso(form.insuranceExpiry),
        serviceDue: iso(form.serviceDue),
        mileage: form.mileage ? Number(form.mileage) : undefined,
        notes: form.notes.trim() || undefined,
      };
      const saved = vehicle
        ? await services.transport.updateVehicle(vehicle.id, { ...payload, status: form.status })
        : await services.transport.createVehicle({ ...payload, careHomeId: form.careHomeId });
      toast(vehicle ? 'Vehicle saved.' : `${saved.registration} added to the register.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={vehicle ? `Change ${vehicle.registration}` : 'Add a vehicle'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <SelectField label="Which home does it belong to?" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} disabled={!!vehicle} required />
      <TextField label="Registration number" value={form.registration} onChange={set('registration')} error={errors['registration']} required autoComplete="off" />
      <div className="form-grid">
        <TextField label="Make" value={form.make} onChange={set('make')} autoComplete="off" />
        <TextField label="Model" value={form.modelName} onChange={set('modelName')} autoComplete="off" />
      </div>
      <div className="form-grid">
        <SelectField label="Kind of vehicle" value={form.vehicleType} onChange={set('vehicleType')} options={VEHICLE_TYPE_OPTIONS} />
        {vehicle ? <SelectField label="Status" value={form.status} onChange={set('status')} options={VEHICLE_STATUS_OPTIONS} /> : <TextField label="Mileage" type="number" value={form.mileage} onChange={set('mileage')} />}
      </div>
      <div className="form-grid">
        <TextField label="Seats (including the driver)" type="number" value={form.seats} onChange={set('seats')} error={errors['seats']} required />
        <TextField label="Wheelchair spaces" type="number" value={form.wheelchairSpaces} onChange={set('wheelchairSpaces')} />
      </div>
      <h3>Papers and servicing</h3>
      <p className="muted small-text" style={{ marginTop: 0 }}>We remind you 60, 30 and 7 days before each date. A vehicle with an expired MOT, tax or insurance cannot be booked.</p>
      <div className="form-grid">
        {VEHICLE_DATE_FIELDS.map((field) => <TextField key={field.key} label={field.label} type="date" value={form[field.key]} onChange={set(field.key)} />)}
      </div>
      {vehicle ? <TextField label="Mileage" type="number" value={form.mileage} onChange={set('mileage')} /> : null}
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
