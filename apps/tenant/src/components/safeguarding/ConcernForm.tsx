'use client';

import { useMemo, useState } from 'react';
import { hasPermission, type SafeguardingRaised } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { SAFEGUARDING_CATEGORY_OPTIONS } from '../../constants/safeguarding';
import type { ConcernDraft } from '../../interfaces/safeguarding.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';
import { useCareHomeStore } from '../../store/care-home.store';

const EMPTY: ConcernDraft = { careHomeId: '', concernCategory: '', individualName: '', individualReference: '', occurredAt: '', description: '', protectiveActions: '', severity: 'MEDIUM', isConfidential: false };

interface ConcernFormProps {
  /** Called with the result once the concern is raised, so the page can open the case when the person may read it. */
  onRaised?: (raised: SafeguardingRaised) => void;
  onCancel?: () => void;
}

/** Raising a concern in plain steps. After it is sent the person sees the reference and nothing more. */
export function ConcernForm({ onRaised, onCancel }: ConcernFormProps) {
  const access = useAuthStore((state) => state.profile?.access);
  const allHomes = useCareHomeStore((state) => state.homes);
  const homes = useMemo(() => allHomes.filter((home) => hasPermission(access, 'safeguarding:create', home.id)), [allHomes, access]);
  const [form, setForm] = useState<ConcernDraft>({ ...EMPTY, careHomeId: homes.length === 1 ? homes[0].id : '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [raised, setRaised] = useState<SafeguardingRaised | null>(null);
  const set = (key: keyof ConcernDraft) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function send() {
    const found = validateFields(form as unknown as Record<string, string>, {
      careHomeId: [rules.required('The care home')],
      concernCategory: [rules.required('The kind of concern')],
      individualName: [rules.minLength(2, 'The name')],
      description: [rules.minLength(10, 'What happened')],
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = await services.safeguarding.raise({
        ...form,
        individualReference: form.individualReference || undefined,
        occurredAt: form.occurredAt || undefined,
        protectiveActions: form.protectiveActions || undefined,
      });
      setRaised(result);
      onRaised?.(result);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (raised) {
    return (
      <div className="stack" role="status">
        <div className="alert g"><span><strong>Thank you. Your concern has been passed to the safeguarding team.</strong></span></div>
        <p style={{ margin: 0 }}>Your reference is <strong>{raised.reference}</strong>. Keep it safe: you will need it if you want to ask about this later.</p>
        <p className="muted" style={{ margin: 0 }}>If someone is in immediate danger, call the emergency services now.</p>
        {onCancel ? <div><button type="button" className="btn" onClick={onCancel}>Close</button></div> : null}
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="alert b"><span>Only people who handle safeguarding can read what you write here. You do not need to be certain: if you are worried, tell us.</span></div>
      <SelectField label="Which care home?" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
      <SelectField label="What kind of concern is it?" value={form.concernCategory} onChange={set('concernCategory')} options={SAFEGUARDING_CATEGORY_OPTIONS} placeholder="Choose the closest match" error={errors['concernCategory']} required />
      <div className="form-grid">
        <TextField label="Who is the concern about?" value={form.individualName} onChange={set('individualName')} error={errors['individualName']} required />
        <TextField label="Their reference (if any)" value={form.individualReference} onChange={set('individualReference')} hint="For example a room or resident number" />
      </div>
      <TextAreaField label="What happened or what worries you?" value={form.description} onChange={set('description')} error={errors['description']} required rows={5} hint="Write what you saw or were told, in your own words." />
      <TextField label="When did it happen? (if you know)" type="date" value={form.occurredAt} onChange={set('occurredAt')} />
      <TextAreaField label="What have you done to keep them safe?" value={form.protectiveActions} onChange={set('protectiveActions')} rows={3} />
      <SelectField label="How serious does it seem?" value={form.severity} onChange={set('severity')} options={RISK_LEVEL_OPTIONS} />
      <CheckboxField label="Keep my name confidential. Only the safeguarding lead will see who raised this." checked={form.isConfidential} onChange={(checked) => setForm((current) => ({ ...current, isConfidential: checked }))} />
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        {onCancel ? <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button> : null}
        <button type="button" className="btn primary" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Raise the concern'}</button>
      </div>
    </div>
  );
}
