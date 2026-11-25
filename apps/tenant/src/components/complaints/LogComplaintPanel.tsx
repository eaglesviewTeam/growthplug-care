'use client';

import { useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ComplaintCreated } from '@growthplug-care/shared-types';
import { COMPLAINT_CATEGORY_OPTIONS } from '../../constants/complaints';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface LogComplaintPanelProps {
  onClose: () => void;
  onLogged: (created: ComplaintCreated, canOpen: boolean) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Logs a complaint in plain words. The deadlines are worked out from the date it was received. */
export function LogComplaintPanel({ onClose, onLogged }: LogComplaintPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState({ careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), category: '', receivedAt: today(), complainantName: '', complainantEmail: '', complainantPhone: '', relationshipToResident: '', residentName: '', description: '', desiredOutcome: '' });
  const [acknowledged, setAcknowledged] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const canView = usePermission('complaint:view', form.careHomeId || undefined);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, {
      careHomeId: [rules.required('The care home')],
      category: [rules.required('The kind of complaint')],
      complainantName: [rules.minLength(2, 'The complainant’s name')],
      description: [rules.minLength(10, 'What happened')],
    });
    if (form.complainantEmail && !!rules.email(form.complainantEmail)) found['complainantEmail'] = 'Enter a valid email address.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await services.complaints.create({ ...form, receivedAt: new Date(`${form.receivedAt}T12:00:00Z`).toISOString(), acknowledgedOnReceipt: acknowledged });
      toast(`Complaint ${created.reference} logged.`);
      onLogged(created, canView);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Log a complaint"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Log the complaint'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>We will remind the team to acknowledge it within 3 days and to reply in writing within 28 days.</p>
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
      <div className="form-grid">
        <SelectField label="What is it about?" value={form.category} onChange={set('category')} options={COMPLAINT_CATEGORY_OPTIONS} placeholder="Choose one" error={errors['category']} required />
        <TextField label="Date received" type="date" value={form.receivedAt} onChange={set('receivedAt')} />
      </div>
      <TextField label="Who is complaining?" value={form.complainantName} onChange={set('complainantName')} error={errors['complainantName']} required autoComplete="off" />
      <div className="form-grid">
        <TextField label="Their email" type="email" value={form.complainantEmail} onChange={set('complainantEmail')} error={errors['complainantEmail']} autoComplete="off" />
        <TextField label="Their phone" value={form.complainantPhone} onChange={set('complainantPhone')} autoComplete="off" />
      </div>
      <div className="form-grid">
        <TextField label="Their relationship to the resident" value={form.relationshipToResident} onChange={set('relationshipToResident')} placeholder="e.g. Daughter" />
        <TextField label="Resident concerned" value={form.residentName} onChange={set('residentName')} />
      </div>
      <TextAreaField label="What happened?" value={form.description} onChange={set('description')} error={errors['description']} required rows={5} />
      <TextAreaField label="What would they like to happen?" value={form.desiredOutcome} onChange={set('desiredOutcome')} rows={3} />
      <CheckboxField label="I have already acknowledged this complaint with the complainant" checked={acknowledged} onChange={setAcknowledged} />
    </SideSlider>
  );
}
