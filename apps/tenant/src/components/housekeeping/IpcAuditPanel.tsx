'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_IPC_AUDIT_FORM } from '../../constants/housekeeping';
import type { IpcAuditForm } from '../../interfaces/housekeeping.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface IpcAuditPanelProps {
  onClose: () => void;
  onSaved: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Records an infection control audit. The overall score is the average of the scores you give, and the next audit is due in 90 days. */
export function IpcAuditPanel({ onClose, onSaved }: IpcAuditPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState<IpcAuditForm>({ ...EMPTY_IPC_AUDIT_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), auditedAt: today() });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof IpcAuditForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields({ careHomeId: form.careHomeId, area: form.area }, { careHomeId: [rules.required('The care home')], area: [rules.minLength(2, 'The area')] });
    const scores = [form.handHygieneScore, form.ppeScore, form.environmentScore];
    if (scores.every((score) => !score.trim())) found['scores'] = 'Give at least one score.';
    if (scores.some((score) => score.trim() && !(Number.isInteger(Number(score)) && Number(score) >= 0 && Number(score) <= 100))) found['scores'] = 'Scores are whole numbers from 0 to 100.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const score = (value: string) => (value.trim() ? Number(value) : undefined);
      await services.housekeeping.createIpcAudit({ careHomeId: form.careHomeId, area: form.area.trim(), auditedAt: new Date(`${form.auditedAt}T12:00:00Z`).toISOString(), handHygieneScore: score(form.handHygieneScore), ppeScore: score(form.ppeScore), environmentScore: score(form.environmentScore), findings: form.findings.trim() || undefined });
      toast('Audit recorded.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Record an IPC audit" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save audit'}</button></>}>
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
      <div className="form-grid">
        <TextField label="Area audited" value={form.area} onChange={set('area')} error={errors['area']} required />
        <TextField label="Date" type="date" value={form.auditedAt} onChange={set('auditedAt')} />
      </div>
      <p className="muted small-text">Score each area out of 100.</p>
      <div className="form-grid">
        <TextField label="Hand hygiene" type="number" value={form.handHygieneScore} onChange={set('handHygieneScore')} />
        <TextField label="PPE use" type="number" value={form.ppeScore} onChange={set('ppeScore')} />
        <TextField label="Environment" type="number" value={form.environmentScore} onChange={set('environmentScore')} error={errors['scores']} />
      </div>
      <TextAreaField label="Findings and what needs to improve" value={form.findings} onChange={set('findings')} rows={4} />
    </SideSlider>
  );
}
