'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, CheckboxField, toast } from '@growthplug-care/shared-ui';
import { PERSON_RECORD_TITLES, REGISTRATION_BODY_OPTIONS } from '../../constants/workforce';
import type { PersonRecordKind } from '../../interfaces/workforce.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

const today = () => new Date().toISOString().slice(0, 10);

interface PersonRecordPanelProps {
  userId: string;
  kind: PersonRecordKind;
  onClose: () => void;
  onSaved: () => void;
}

/** One panel for the smaller registers: qualification, registration, competency, supervision and appraisal. */
export function PersonRecordPanel({ userId, kind, onClose, onSaved }: PersonRecordPanelProps) {
  const [form, setForm] = useState({ title: '', awardingBody: '', awardedAt: '', body: '', registrationNumber: '', expiresAt: '', lastCheckedAt: '', competency: '', assessedAt: today(), nextDueAt: '', occurredAt: today(), notes: '' });
  const [isCompetent, setIsCompetent] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const schema: Record<string, ReturnType<typeof rules.required>[]> = {
      qualification: { title: [rules.required('The qualification')] },
      registration: { body: [rules.required('The registering body')], registrationNumber: [rules.required('The registration number')] },
      competency: { competency: [rules.required('The competency')], assessedAt: [rules.required('The assessment date')] },
      supervision: { occurredAt: [rules.required('The date')] },
      appraisal: { occurredAt: [rules.required('The date')] },
    }[kind] as Record<string, ReturnType<typeof rules.required>[]>;
    const found = validateFields(form, schema);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (kind === 'qualification') await services.workforce.addQualification(userId, { title: form.title, awardingBody: form.awardingBody || undefined, awardedAt: form.awardedAt || undefined });
      if (kind === 'registration') await services.workforce.addRegistration(userId, { body: form.body, registrationNumber: form.registrationNumber, expiresAt: form.expiresAt || undefined, lastCheckedAt: form.lastCheckedAt || undefined });
      if (kind === 'competency') await services.workforce.addCompetency(userId, { competency: form.competency, assessedAt: form.assessedAt, isCompetent, nextDueAt: form.nextDueAt || undefined, notes: form.notes || undefined });
      if (kind === 'supervision' || kind === 'appraisal') await services.workforce.addReview(userId, { type: kind.toUpperCase(), occurredAt: form.occurredAt, nextDueAt: form.nextDueAt || undefined, notes: form.notes || undefined });
      toast('Saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={PERSON_RECORD_TITLES[kind]}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      {kind === 'qualification' ? (
        <>
          <TextField label="Qualification" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Level 3 Diploma in Adult Care" />
          <div className="form-grid">
            <TextField label="Awarded by" value={form.awardingBody} onChange={set('awardingBody')} />
            <TextField label="Date awarded" type="date" value={form.awardedAt} onChange={set('awardedAt')} />
          </div>
        </>
      ) : null}
      {kind === 'registration' ? (
        <>
          <SelectField label="Registered with" value={form.body} onChange={set('body')} options={REGISTRATION_BODY_OPTIONS} placeholder="Choose one" error={errors['body']} required />
          <TextField label="Registration number" value={form.registrationNumber} onChange={set('registrationNumber')} error={errors['registrationNumber']} required />
          <div className="form-grid">
            <TextField label="Expires" type="date" value={form.expiresAt} onChange={set('expiresAt')} />
            <TextField label="Last checked" type="date" value={form.lastCheckedAt} onChange={set('lastCheckedAt')} />
          </div>
        </>
      ) : null}
      {kind === 'competency' ? (
        <>
          <TextField label="Competency" value={form.competency} onChange={set('competency')} error={errors['competency']} required placeholder="e.g. Medication administration" />
          <div className="form-grid">
            <TextField label="Date assessed" type="date" value={form.assessedAt} onChange={set('assessedAt')} error={errors['assessedAt']} required />
            <TextField label="Reassess by" type="date" value={form.nextDueAt} onChange={set('nextDueAt')} />
          </div>
          <CheckboxField label="Judged competent" checked={isCompetent} onChange={setIsCompetent} />
          <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
        </>
      ) : null}
      {kind === 'supervision' || kind === 'appraisal' ? (
        <>
          <TextField label="Date held" type="date" value={form.occurredAt} onChange={set('occurredAt')} error={errors['occurredAt']} required />
          <TextField label="Next one due" type="date" value={form.nextDueAt} onChange={set('nextDueAt')} hint={kind === 'supervision' ? 'Left blank, it is suggested as 2 months from now.' : 'Left blank, it is suggested as 12 months from now.'} />
          <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={4} />
        </>
      ) : null}
    </SideSlider>
  );
}
