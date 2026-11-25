'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ContinuityPlanDetail } from '@growthplug-care/shared-types';
import { PLAN_TYPE_OPTIONS, WHOLE_ORGANISATION } from '../../constants/continuity';
import { contactRowsFrom, type ContactFormRow } from '../../interfaces/continuity.interface';
import { services } from '../../lib/api';
import { useUserChoices } from '../../lib/useUserChoices';
import { useOrganisationPermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { ContactsEditor, contactPayload, validateContacts } from './ContactsEditor';

interface PlanFormPanelProps {
  /** Present when editing a draft; absent when writing a new plan. */
  plan?: ContinuityPlanDetail;
  onClose: () => void;
  onSaved: (plan: ContinuityPlanDetail) => void;
}

const dateInput = (value: string | null | undefined) => (value ? value.slice(0, 10) : '');

/** Writes a plan in plain words: what could happen, the steps to follow and who to ring. */
export function PlanFormPanel({ plan, onClose, onSaved }: PlanFormPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canCoverOrganisation = useOrganisationPermission('continuity:create');
  const people = useUserChoices();
  const [form, setForm] = useState({
    careHomeId: plan ? (plan.careHomeId ?? WHOLE_ORGANISATION) : contextHomeId || (homes.length === 1 ? homes[0].id : ''),
    type: plan?.type ?? '',
    title: plan?.title ?? '',
    scenario: plan?.scenario ?? '',
    content: plan?.content ?? '',
    ownerId: plan?.ownerId ?? '',
    reviewDate: dateInput(plan?.reviewDate),
  });
  const [contacts, setContacts] = useState<ContactFormRow[]>(plan ? [] : []);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, { careHomeId: [rules.required('The care home')], type: [rules.required('The kind of plan')], title: [rules.minLength(3, 'The title')] });
    const contactErrors = plan ? {} : validateContacts(contacts);
    setErrors({ ...found, ...contactErrors });
    if (Object.keys(found).length || Object.keys(contactErrors).length) return;
    setBusy(true);
    try {
      const base = { type: form.type, title: form.title.trim(), scenario: form.scenario.trim() || undefined, content: form.content.trim() || undefined, ownerId: form.ownerId || undefined, reviewDate: form.reviewDate ? new Date(`${form.reviewDate}T12:00:00Z`).toISOString() : undefined };
      const saved = plan
        ? await services.continuity.updatePlan(plan.id, base)
        : await services.continuity.createPlan({ ...base, careHomeId: form.careHomeId === WHOLE_ORGANISATION ? undefined : form.careHomeId, contacts: contacts.length ? contactPayload(contacts) : undefined });
      toast(plan ? 'Plan saved.' : `Draft ${saved.reference} created. It goes live once someone else approves it.`);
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
      title={plan ? 'Edit this draft' : 'Write a new plan'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : plan ? 'Save changes' : 'Save as a draft'}</button></>}
    >
      {!plan ? <p className="muted small-text" style={{ marginTop: 0 }}>A new plan starts as a draft. Someone other than you must approve it before it goes live.</p> : null}
      <SelectField
        label="Which home is it for?"
        value={form.careHomeId}
        onChange={set('careHomeId')}
        options={[...(canCoverOrganisation ? [{ value: WHOLE_ORGANISATION, label: 'Every home (whole organisation)' }] : []), ...homes.map((home) => ({ value: home.id, label: home.name }))]}
        placeholder="Choose one"
        error={errors['careHomeId']}
        disabled={!!plan}
        required
      />
      <div className="form-grid">
        <SelectField label="What kind of plan?" value={form.type} onChange={set('type')} options={PLAN_TYPE_OPTIONS} placeholder="Choose one" error={errors['type']} required />
        <SelectField label="Who looks after it?" value={form.ownerId} onChange={set('ownerId')} options={people} placeholder="Me" />
      </div>
      <TextField label="Title" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Fire evacuation: Oakfield House" />
      <TextAreaField label="When does it apply?" value={form.scenario} onChange={set('scenario')} rows={3} hint="Describe the situation in a sentence or two." />
      <TextAreaField label="What to do, step by step" value={form.content} onChange={set('content')} rows={10} hint="One step per line. A short heading on its own line is fine." />
      <TextField label="Review by" type="date" value={form.reviewDate} onChange={set('reviewDate')} hint="Leave blank for one year after approval." />
      {!plan ? (
        <>
          <h3>Who to ring</h3>
          <ContactsEditor rows={contacts} onChange={setContacts} errors={errors} />
        </>
      ) : null}
    </SideSlider>
  );
}

export { contactRowsFrom };
