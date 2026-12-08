'use client';

import { useState, type ReactNode } from 'react';
import type { ComplimentDetail } from '@growthplug-care/shared-types';
import { CheckboxField, MultiSelectField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ACKNOWLEDGEMENT_METHOD_OPTIONS, COMPLIMENT_NATURE_OPTIONS, FEEDBACK_CHANNEL_OPTIONS, FEEDBACK_PROVIDER_OPTIONS, YES_NO_OPTIONS, yesNo } from '../../constants/feedback';
import { services } from '../../lib/api';
import { useFeedbackLookups } from '../../lib/useFeedbackLookups';
import { useUserChoices } from '../../lib/useUserChoices';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface ComplimentPanelProps {
  compliment?: ComplimentDetail;
  onClose: () => void;
  onSaved: (compliment: ComplimentDetail) => void;
  header?: ReactNode;
}

const today = () => new Date().toISOString().slice(0, 10);
const choice = (value: boolean | null | undefined) => (value === null || value === undefined ? '' : String(value));

/** Records a compliment, or changes one. Staff named in it are told, so the recognition reaches them. */
export function ComplimentPanel({ compliment, onClose, onSaved, header }: ComplimentPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const staff = useUserChoices();
  const [form, setForm] = useState({
    careHomeId: compliment?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')), providerType: compliment?.providerType ?? '', providerName: compliment?.providerName ?? '',
    providerContact: compliment?.providerContact ?? '', receivedAt: compliment?.receivedAt.slice(0, 10) ?? today(), residentId: compliment?.residentId ?? '', receivedById: compliment?.receivedById ?? '',
    channel: compliment?.channel ?? '', nature: compliment?.nature ?? '', details: compliment?.details ?? '', actionsTaken: compliment?.actionsTaken ?? '',
    shareWithTeam: choice(compliment?.shareWithTeam), staffRecognition: choice(compliment?.staffRecognition), acknowledgementMethod: compliment?.acknowledgementMethod ?? '',
  });
  const [staffIds, setStaffIds] = useState<string[]>(compliment?.staffIds ?? []);
  const [acknowledged, setAcknowledged] = useState(compliment?.acknowledged ?? false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { residents } = useFeedbackLookups(form.careHomeId);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!form.careHomeId) return setError('Choose the care home.');
    if (!form.providerType || !form.channel || !form.nature) return setError('Say who gave it, how it arrived and what it is about.');
    if (form.details.trim().length < 3) return setError('Write what they said.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        ...form, receivedAt: new Date(`${form.receivedAt}T12:00:00Z`).toISOString(), staffIds, acknowledged,
        shareWithTeam: yesNo(form.shareWithTeam), staffRecognition: yesNo(form.staffRecognition), acknowledgementMethod: acknowledged ? form.acknowledgementMethod : '',
      };
      if (compliment) delete payload['careHomeId'];
      for (const key of Object.keys(payload)) if (payload[key] === '' || payload[key] === undefined) delete payload[key];
      const saved = compliment ? await services.compliments.update(compliment.id, payload) : await services.compliments.create(payload);
      toast(compliment ? 'Compliment updated.' : `Compliment ${saved.reference} recorded.`);
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={compliment ? 'Edit compliment' : 'Record a compliment'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {header}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <section className="form-section">
        <h3>Who gave the feedback</h3>
        {compliment ? null : <SelectField label="Care home" value={form.careHomeId} onChange={(value) => setForm((current) => ({ ...current, careHomeId: value, residentId: '' }))} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />}
        <div className="form-grid">
          <SelectField label="Who are they?" value={form.providerType} onChange={set('providerType')} options={FEEDBACK_PROVIDER_OPTIONS} placeholder="Choose one" required />
          <TextField label="Their name" value={form.providerName} onChange={set('providerName')} autoComplete="off" />
          <TextField label="How to contact them" value={form.providerContact} onChange={set('providerContact')} autoComplete="off" />
          <SelectField label="Resident it relates to" value={form.residentId} onChange={set('residentId')} options={residents} placeholder="None" />
        </div>
      </section>
      <section className="form-section">
        <h3>What they said</h3>
        <div className="form-grid">
          <TextField label="Date received" type="date" value={form.receivedAt} onChange={set('receivedAt')} />
          <SelectField label="How did it arrive?" value={form.channel} onChange={set('channel')} options={FEEDBACK_CHANNEL_OPTIONS} placeholder="Choose one" required />
          <SelectField label="Who received it?" value={form.receivedById} onChange={set('receivedById')} options={staff} placeholder="Me" />
          <SelectField label="What is it about?" value={form.nature} onChange={set('nature')} options={COMPLIMENT_NATURE_OPTIONS} placeholder="Choose one" required />
        </div>
        <TextAreaField label="Details" value={form.details} onChange={set('details')} rows={5} required />
        <TextAreaField label="What has been done with it?" value={form.actionsTaken} onChange={set('actionsTaken')} rows={2} />
      </section>
      <section className="form-section">
        <h3>Recognition</h3>
        <MultiSelectField label="Staff it mentions" options={staff} value={staffIds} onChange={setStaffIds} placeholder="None" hint="They are told about it." />
        <div className="form-grid">
          <SelectField label="Share with the team?" value={form.shareWithTeam} onChange={set('shareWithTeam')} options={YES_NO_OPTIONS} placeholder="Not decided yet" />
          <SelectField label="Put forward for staff recognition?" value={form.staffRecognition} onChange={set('staffRecognition')} options={YES_NO_OPTIONS} placeholder="Not decided yet" />
        </div>
      </section>
      <section className="form-section">
        <h3>Acknowledgement</h3>
        <CheckboxField label="We have thanked them" checked={acknowledged} onChange={setAcknowledged} />
        {acknowledged ? <SelectField label="How?" value={form.acknowledgementMethod} onChange={set('acknowledgementMethod')} options={ACKNOWLEDGEMENT_METHOD_OPTIONS} placeholder="Choose one" /> : null}
      </section>
      {compliment ? null : <p className="muted small-text">You can add cards, letters and photos once it is saved.</p>}
    </SideSlider>
  );
}
