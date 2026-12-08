'use client';

import { useState, type ReactNode } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ComplaintCreated } from '@growthplug-care/shared-types';
import { COMPLAINT_CATEGORY_OPTIONS } from '../../constants/complaints';
import { ACKNOWLEDGEMENT_METHOD_OPTIONS, DUTY_OF_CANDOUR_OPTIONS, FEEDBACK_CHANNEL_OPTIONS, FEEDBACK_PROVIDER_OPTIONS, NOTIFIABLE_OPTIONS, YES_NO_OPTIONS, yesNo } from '../../constants/feedback';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { useFeedbackLookups } from '../../lib/useFeedbackLookups';
import { usePermission } from '../../lib/usePermission';
import { useUserChoices } from '../../lib/useUserChoices';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface LogComplaintPanelProps {
  onClose: () => void;
  onLogged: (created: ComplaintCreated, canOpen: boolean) => void;
  /** Shown above the form, such as the choice between a compliment and a complaint. */
  header?: ReactNode;
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Logs a complaint in plain words, in the order the feedback form asks: who gave it, what it is about, how serious it
 * is, and whether it was acknowledged. Deadlines come from the date received. Saying an investigation is needed raises
 * an action for it, because recording a complaint is not the same as investigating it.
 */
export function LogComplaintPanel({ onClose, onLogged, header }: LogComplaintPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const staff = useUserChoices();
  const [form, setForm] = useState({
    careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), category: '', receivedAt: today(), providerType: '', complainantName: '', complainantEmail: '', complainantPhone: '',
    relationshipToResident: '', residentId: '', residentName: '', receivedById: '', channel: '', description: '', desiredOutcome: '', actionsAlreadyTaken: '',
    severity: '', relatedIncidentId: '', investigationRequired: '', dutyOfCandour: '', notifiable: '', acknowledgementMethod: '',
  });
  const [acknowledged, setAcknowledged] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { residents, incidents } = useFeedbackLookups(form.careHomeId);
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
      const payload: Record<string, unknown> = {
        ...form, receivedAt: new Date(`${form.receivedAt}T12:00:00Z`).toISOString(), acknowledgedOnReceipt: acknowledged, investigationRequired: yesNo(form.investigationRequired),
        acknowledgementMethod: acknowledged ? form.acknowledgementMethod : '', residentName: form.residentId ? residents.find((entry) => entry.value === form.residentId)?.label ?? form.residentName : form.residentName,
      };
      for (const key of Object.keys(payload)) if (payload[key] === '' || payload[key] === undefined) delete payload[key];
      const created = await services.complaints.create(payload);
      toast(`Complaint ${created.reference} logged.${payload['investigationRequired'] ? ' An investigation action was raised.' : ''}`);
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
      {header}
      <p className="muted small-text" style={{ marginTop: 0 }}>A reference number is given when you save. We will remind the team to acknowledge it within 3 days and to reply in writing within 28 days.</p>
      <section className="form-section">
        <h3>Who gave the feedback</h3>
        <SelectField label="Care home" value={form.careHomeId} onChange={(value) => setForm((current) => ({ ...current, careHomeId: value, residentId: '', relatedIncidentId: '' }))} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
        <div className="form-grid">
          <SelectField label="Who are they?" value={form.providerType} onChange={set('providerType')} options={FEEDBACK_PROVIDER_OPTIONS} placeholder="Choose one" />
          <TextField label="Their name" value={form.complainantName} onChange={set('complainantName')} error={errors['complainantName']} required autoComplete="off" />
          <TextField label="Their email" type="email" value={form.complainantEmail} onChange={set('complainantEmail')} error={errors['complainantEmail']} autoComplete="off" />
          <TextField label="Their phone" value={form.complainantPhone} onChange={set('complainantPhone')} autoComplete="off" />
          <TextField label="Their relationship to the resident" value={form.relationshipToResident} onChange={set('relationshipToResident')} placeholder="e.g. Daughter" />
          {residents.length ? (
            <SelectField label="Resident concerned" value={form.residentId} onChange={set('residentId')} options={residents} placeholder="None" />
          ) : (
            <TextField label="Resident concerned" value={form.residentName} onChange={set('residentName')} />
          )}
        </div>
      </section>
      <section className="form-section">
        <h3>What it is about</h3>
        <div className="form-grid">
          <SelectField label="What is it about?" value={form.category} onChange={set('category')} options={COMPLAINT_CATEGORY_OPTIONS} placeholder="Choose one" error={errors['category']} required />
          <TextField label="Date received" type="date" value={form.receivedAt} onChange={set('receivedAt')} />
          <SelectField label="How did it arrive?" value={form.channel} onChange={set('channel')} options={FEEDBACK_CHANNEL_OPTIONS} placeholder="Choose one" />
          <SelectField label="Who received it?" value={form.receivedById} onChange={set('receivedById')} options={staff} placeholder="Me" />
        </div>
        <TextAreaField label="What happened?" value={form.description} onChange={set('description')} error={errors['description']} required rows={5} />
        <TextAreaField label="What would they like to happen?" value={form.desiredOutcome} onChange={set('desiredOutcome')} rows={3} />
        <TextAreaField label="What has already been done?" value={form.actionsAlreadyTaken} onChange={set('actionsAlreadyTaken')} rows={3} />
      </section>
      <section className="form-section">
        <h3>How serious it is</h3>
        <div className="form-grid">
          <SelectField label="Severity" value={form.severity} onChange={set('severity')} options={RISK_LEVEL_OPTIONS} placeholder="Choose one" />
          <SelectField label="Related incident" value={form.relatedIncidentId} onChange={set('relatedIncidentId')} options={incidents} placeholder="None" />
          <SelectField label="Does it need an investigation?" value={form.investigationRequired} onChange={set('investigationRequired')} options={YES_NO_OPTIONS} placeholder="Not decided yet" hint="Yes raises an investigation action." />
          <SelectField label="Duty of candour applies?" value={form.dutyOfCandour} onChange={set('dutyOfCandour')} options={DUTY_OF_CANDOUR_OPTIONS} placeholder="Choose one" />
          <SelectField label="Notifiable to CQC or others?" value={form.notifiable} onChange={set('notifiable')} options={NOTIFIABLE_OPTIONS} placeholder="Choose one" />
        </div>
      </section>
      <section className="form-section">
        <h3>Acknowledgement</h3>
        <CheckboxField label="I have already acknowledged this complaint with the complainant" checked={acknowledged} onChange={setAcknowledged} />
        {acknowledged ? <SelectField label="How was it acknowledged?" value={form.acknowledgementMethod} onChange={set('acknowledgementMethod')} options={ACKNOWLEDGEMENT_METHOD_OPTIONS} placeholder="Choose one" /> : null}
      </section>
      <p className="muted small-text">You can add letters, photos and other files once the complaint is logged.</p>
    </SideSlider>
  );
}
