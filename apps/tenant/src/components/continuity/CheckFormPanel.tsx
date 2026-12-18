'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { PREPAREDNESS_CHECK_TYPE_LABELS, PREPAREDNESS_DEFAULT_FREQUENCY_DAYS, type PreparednessCheckSummary, type PreparednessCheckType } from '@growthplug-care/shared-types';
import { AiDraftButton } from '../actions/AiDraftButton';
import { CHECK_TYPE_OPTIONS } from '../../constants/continuity';
import { services } from '../../lib/api';
import { useUserChoices } from '../../lib/useUserChoices';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface CheckFormPanelProps {
  check?: PreparednessCheckSummary;
  onClose: () => void;
  onSaved: () => void;
}

const dateInput = (value: string | null | undefined) => (value ? value.slice(0, 10) : '');
const inAWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

/** Sets up a recurring drill or test: what it is, how often, and who does it. */
export function CheckFormPanel({ check, onClose, onSaved }: CheckFormPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const people = useUserChoices();
  const [form, setForm] = useState({
    careHomeId: check?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')),
    checkType: check?.checkType ?? '',
    title: check?.title ?? '',
    frequencyDays: String(check?.frequencyDays ?? ''),
    nextDueAt: dateInput(check?.nextDueAt) || inAWeek(),
    assigneeId: check?.assigneeId ?? '',
    steps: check?.steps ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  function chooseType(value: string) {
    setForm((current) => ({
      ...current,
      checkType: value,
      title: current.title || PREPAREDNESS_CHECK_TYPE_LABELS[value as PreparednessCheckType] || '',
      frequencyDays: current.frequencyDays || String(PREPAREDNESS_DEFAULT_FREQUENCY_DAYS[value as PreparednessCheckType] ?? ''),
    }));
  }

  async function save() {
    const found = validateFields(form, { careHomeId: [rules.required('The care home')], checkType: [rules.required('The kind of check')], title: [rules.minLength(3, 'The title')] });
    const days = Number(form.frequencyDays);
    if (!Number.isInteger(days) || days < 1 || days > 1095) found['frequencyDays'] = 'Enter how many days between checks (1 to 1095).';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const due = new Date(`${form.nextDueAt}T12:00:00Z`).toISOString();
      if (check) await services.continuity.updateCheck(check.id, { title: form.title.trim(), frequencyDays: days, nextDueAt: due, assigneeId: form.assigneeId || undefined, steps: form.steps });
      else await services.continuity.createCheck({ careHomeId: form.careHomeId, checkType: form.checkType, title: form.title.trim(), frequencyDays: days, nextDueAt: due, assigneeId: form.assigneeId || undefined, steps: form.steps.trim() || undefined });
      toast(check ? 'Check saved.' : 'Check set up.');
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
      title={check ? 'Change this check' : 'Set up a recurring check'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} disabled={!!check} required />
      <SelectField label="What kind of check?" value={form.checkType} onChange={chooseType} options={CHECK_TYPE_OPTIONS} placeholder="Choose one" error={errors['checkType']} disabled={!!check} required />
      <TextField label="Name of the check" value={form.title} onChange={set('title')} error={errors['title']} required />
      <div className="form-grid">
        <TextField label="Repeat every (days)" type="number" value={form.frequencyDays} onChange={set('frequencyDays')} error={errors['frequencyDays']} hint="30 is monthly, 180 is every six months." required />
        <TextField label="Next due on" type="date" value={form.nextDueAt} onChange={set('nextDueAt')} />
      </div>
      <SelectField label="Who carries it out?" value={form.assigneeId} onChange={set('assigneeId')} options={people} placeholder="The home manager" hint="They are sent a task a week before it is due." />
      <TextAreaField label="Steps to follow" value={form.steps} onChange={set('steps')} rows={6} hint="One step per line. The person recording the result sees them." />
      <AiDraftButton purpose="DRILL_STEPS" title={form.title} existing={form.steps} onDraft={set('steps')} />
    </SideSlider>
  );
}
