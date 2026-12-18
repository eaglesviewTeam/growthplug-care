'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { CarePlanDetail, CareResidentRef } from '@growthplug-care/shared-types';
import { CARE_PLAN_DOMAIN_OPTIONS, EMPTY_PLAN_FORM } from '../../constants/care';
import type { CarePlanForm } from '../../interfaces/care.interface';
import { AiDraftButton } from '../actions/AiDraftButton';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

interface CarePlanPanelProps {
  /** Set when writing for a known resident, so there is nothing to choose. */
  resident?: { id: string; name: string; reference: string };
  /** Set when editing a draft. */
  plan?: CarePlanDetail;
  defaultDomain?: string;
  onClose: () => void;
  onSaved: (plan: CarePlanDetail) => void;
}

/** Writes or edits a draft care plan. A draft does nothing until a second person approves it. */
export function CarePlanPanel({ resident, plan, defaultDomain, onClose, onSaved }: CarePlanPanelProps) {
  const [form, setForm] = useState<CarePlanForm>(
    plan
      ? { residentId: plan.residentId, domain: plan.domain, title: plan.title, summary: plan.summary ?? '', goals: plan.goals ?? '', interventions: plan.interventions ?? '', risks: plan.risks ?? '', preferences: plan.preferences ?? '' }
      : { ...EMPTY_PLAN_FORM, residentId: resident?.id ?? '', domain: defaultDomain ?? '' },
  );
  const [residents, setResidents] = useState<CareResidentRef[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof CarePlanForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (resident || plan) return;
    services.care.residents(OPTIONS_QUERY).then((result) => setResidents(result.data)).catch(() => undefined);
  }, [resident, plan]);

  async function save() {
    const found = validateFields({ ...form }, { residentId: [rules.required('The resident')], domain: [rules.required('The area of care')], title: [rules.minLength(3, 'The title')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const saved = plan
        ? await services.care.plans.update(plan.id, { title: form.title, summary: form.summary, goals: form.goals, interventions: form.interventions, risks: form.risks, preferences: form.preferences })
        : await services.care.plans.create({ ...form });
      toast(plan ? 'Draft saved.' : `Draft ${saved.reference} saved. Send it for approval when it is ready.`);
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
      title={plan ? `Edit ${plan.reference}` : 'Write a care plan'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>This has to be approved before it is used. Write in plain words that any carer can follow.</p>
      {resident ? <p><strong>{resident.name}</strong> <span className="muted">{resident.reference}</span></p> : null}
      {!resident && !plan ? <SelectField label="Resident" value={form.residentId} onChange={set('residentId')} options={residents.map((entry) => ({ value: entry.id, label: `${entry.name} (${entry.careHomeName})` }))} placeholder="Choose a resident" error={errors['residentId']} required /> : null}
      <SelectField label="Area of care" value={form.domain} onChange={set('domain')} options={CARE_PLAN_DOMAIN_OPTIONS} placeholder="Choose one" error={errors['domain']} disabled={!!plan} required />
      <TextField label="Title" value={form.title} onChange={set('title')} error={errors['title']} maxLength={160} required />
      <TextAreaField label="Summary" value={form.summary} onChange={set('summary')} rows={3} hint="What this plan is for, in a couple of sentences." />
      <AiDraftButton purpose="CARE_PLAN_SUMMARY" title={form.title} existing={form.summary} onDraft={set('summary')} />
      <TextAreaField label="Goals" value={form.goals} onChange={set('goals')} rows={4} hint="What the person and the team want to achieve." />
      <AiDraftButton purpose="CARE_PLAN_GOALS" title={form.title} existing={form.goals} onDraft={set('goals')} />
      <TextAreaField label="What staff will do" value={form.interventions} onChange={set('interventions')} rows={5} hint="Step by step, including how often." />
      <AiDraftButton purpose="CARE_PLAN_INTERVENTIONS" title={form.title} existing={form.interventions} onDraft={set('interventions')} />
      <TextAreaField label="Risks to watch for" value={form.risks} onChange={set('risks')} rows={3} />
      <AiDraftButton purpose="CARE_PLAN_RISKS" title={form.title} existing={form.risks} onDraft={set('risks')} />
      <TextAreaField label="Their preferences" value={form.preferences} onChange={set('preferences')} rows={3} hint="How they like things done." />
    </SideSlider>
  );
}
