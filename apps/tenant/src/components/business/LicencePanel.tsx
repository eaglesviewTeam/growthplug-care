'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { LicenceView, UserView } from '@growthplug-care/shared-types';
import { ConfirmDialog, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_LICENCE_FORM } from '../../constants/business';
import type { LicenceForm } from '../../interfaces/business.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface LicencePanelProps {
  /** A licence to change; leave out to add one. */
  licence?: LicenceView;
  onClose: () => void;
  onSaved: () => void;
}

/** Software and service licences: how many seats, what they cost and when each renews. Do not record personal data here. */
export function LicencePanel({ licence, onClose, onSaved }: LicencePanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState<LicenceForm>(
    licence
      ? { name: licence.name, vendor: licence.vendor ?? '', careHomeId: licence.careHomeId ?? '', seats: String(licence.seats), seatsUsed: String(licence.seatsUsed), annualCost: licence.annualCost === null ? '' : String(licence.annualCost), renewalDate: licence.renewalDate?.slice(0, 10) ?? '', ownerId: licence.ownerId ?? '', notes: licence.notes ?? '' }
      : EMPTY_LICENCE_FORM,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const set = (key: keyof LicenceForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    const found = validateFields(form, { name: [rules.minLength(2, 'The licence name')] });
    const seats = Number(form.seats);
    const used = Number(form.seatsUsed || 0);
    if (!Number.isInteger(seats) || seats < 1) found['seats'] = 'Enter how many seats you hold, at least 1.';
    if (!Number.isInteger(used) || used < 0) found['seatsUsed'] = 'Seats in use must be a whole number, 0 or more.';
    if (form.annualCost.trim() !== '' && !(Number(form.annualCost) >= 0)) found['annualCost'] = 'The cost must be a number, 0 or more.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), vendor: form.vendor.trim() || undefined, seats, seatsUsed: used, annualCost: form.annualCost.trim() === '' ? undefined : Number(form.annualCost), renewalDate: form.renewalDate ? new Date(`${form.renewalDate}T12:00:00Z`).toISOString() : undefined, ownerId: form.ownerId || undefined, notes: form.notes.trim() || undefined };
      if (licence) await services.business.updateLicence(licence.id, payload);
      else await services.business.createLicence({ ...payload, careHomeId: form.careHomeId || undefined });
      toast('Licence saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function cancelLicence() {
    if (!licence) return;
    setBusy(true);
    try {
      await services.business.cancelLicence(licence.id);
      toast('Licence cancelled.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setCancelling(false);
    }
  }

  const readOnly = !!licence && (!licence.canEdit || licence.status === 'CANCELLED');
  return (
    <SideSlider
      title={licence ? licence.name : 'Add a licence'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>{licence && !readOnly ? <button type="button" className="btn danger" onClick={() => setCancelling(true)} disabled={busy}>Cancel licence</button> : null}{!readOnly ? <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button> : null}</>}
    >
      <TextField label="Licence name" value={form.name} onChange={set('name')} error={errors['name']} required disabled={readOnly} />
      <TextField label="Supplier or vendor" value={form.vendor} onChange={set('vendor')} disabled={readOnly} />
      {!licence ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Whole organisation" /> : null}
      <div className="form-grid">
        <TextField label="Seats held" type="number" value={form.seats} onChange={set('seats')} error={errors['seats']} required disabled={readOnly} />
        <TextField label="Seats in use" type="number" value={form.seatsUsed} onChange={set('seatsUsed')} error={errors['seatsUsed']} disabled={readOnly} />
      </div>
      <div className="form-grid">
        <TextField label="Cost a year (£)" type="number" value={form.annualCost} onChange={set('annualCost')} error={errors['annualCost']} disabled={readOnly} />
        <TextField label="Renews on" type="date" value={form.renewalDate} onChange={set('renewalDate')} disabled={readOnly} hint="You are reminded 60 and 30 days before." />
      </div>
      {canViewUsers ? <SelectField label="Who looks after it?" value={form.ownerId} onChange={set('ownerId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Nobody yet" disabled={readOnly} /> : null}
      <TextAreaField label="Notes (optional)" value={form.notes} onChange={set('notes')} rows={3} />
      <ConfirmDialog open={cancelling} title="Cancel this licence?" message="It stops being chased for renewal. You can still see it in the list." confirmLabel="Cancel licence" danger busy={busy} onConfirm={cancelLicence} onCancel={() => setCancelling(false)} />
    </SideSlider>
  );
}
