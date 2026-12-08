'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { CorrectiveActionDetail, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { RAISE_SOURCE_OPTIONS } from '../../constants/cqc-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import type { ActionSeed } from '../../interfaces/action.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface RaiseActionPanelProps {
  seed?: ActionSeed;
  onClose: () => void;
  onRaised: (action: CorrectiveActionDetail) => void;
}

/** Raises an action by hand, or from a finding or review that supplies the home, wording and priority. */
export function RaiseActionPanel({ seed, onClose, onRaised }: RaiseActionPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState({ careHomeId: seed?.careHomeId ?? '', title: seed?.title ?? '', description: '', priority: seed?.priority ?? 'MEDIUM', dueDate: '', ownerId: '', managerId: '', actionPlan: '', rootCause: '', sourceType: seed?.sourceType ?? 'MANUAL', sourceReference: '', verificationRequirements: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const fromSource = !!seed?.sourceId;

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    if (!fromSource && !form.careHomeId) return setError('Choose the care home this is for.');
    if (form.title.trim().length < 3) return setError('Give the action a short title.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, sourceId: seed?.sourceId };
      for (const key of Object.keys(payload)) if (payload[key] === '' || payload[key] === undefined) delete payload[key];
      if (fromSource) delete payload['careHomeId'];
      const created = await services.actions.create(payload);
      toast(`${created.reference} raised.`);
      onRaised(created);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Raise a corrective action" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Raise action'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {seed?.sourceLabel ? <div className="alert b"><span>Raised from <strong>{seed.sourceLabel}</strong>. The care home is taken from it.</span></div> : null}
      {!fromSource ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} required /> : null}
      {!fromSource ? <SelectField label="Where did this come from?" value={form.sourceType} onChange={set('sourceType')} options={RAISE_SOURCE_OPTIONS} /> : null}
      {!fromSource && ['INSPECTION', 'REGULATORY_BREACH'].includes(form.sourceType) ? <TextField label="Report or notice reference" value={form.sourceReference} onChange={set('sourceReference')} placeholder="e.g. the inspection report reference" /> : null}
      <TextField label="What needs to be put right?" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} rows={3} />
      <div className="form-grid">
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={RISK_LEVEL_OPTIONS} />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} hint="Left empty, the due date follows the priority." />
      </div>
      {people.length ? (
        <div className="form-grid">
          <SelectField label="Owner" value={form.ownerId} onChange={set('ownerId')} placeholder="Assign later" options={people.map((person) => ({ value: person.id, label: person.displayName }))} />
          <SelectField label="Responsible manager" value={form.managerId} onChange={set('managerId')} placeholder="The home manager" options={people.map((person) => ({ value: person.id, label: person.displayName }))} />
        </div>
      ) : null}
      <TextAreaField label="Root cause" value={form.rootCause} onChange={set('rootCause')} rows={2} hint="Why the gap happened, so it is fixed at the source." />
      <TextAreaField label="Action plan" value={form.actionPlan} onChange={set('actionPlan')} rows={3} hint="The steps that will put this right." />
      <TextAreaField label="How will it be verified?" value={form.verificationRequirements} onChange={set('verificationRequirements')} rows={2} hint="For example: a photo of the repair and a signed checklist." />
    </SideSlider>
  );
}
