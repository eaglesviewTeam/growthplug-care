'use client';

import { useEffect, useState } from 'react';
import type { ActionPersonView, CorrectiveActionDetail } from '@growthplug-care/shared-types';
import { usePermission } from '../../lib/usePermission';
import { AttachmentsPanel } from '../attachments/AttachmentsPanel';
import { MultiSelectField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Edits what an action says. Every change is written to the action's audit trail. */
export function ActionEditPanel({ action, onClose, onSaved }: { action: CorrectiveActionDetail; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: action.title, description: action.description ?? '', priority: action.priority, dueDate: action.dueDate.slice(0, 10), managerId: action.managerId ?? '', rootCause: action.rootCause ?? '', actionPlan: action.actionPlan ?? '', verificationRequirements: action.verificationRequirements ?? '' });
  const [trainingStaffIds, setTrainingStaffIds] = useState(action.trainingStaff.map((person) => person.id));
  const [managers, setManagers] = useState<ActionPersonView[]>([]);
  const [staff, setStaff] = useState<ActionPersonView[]>([]);
  const [error, setError] = useState('');
  const canAddEvidence = usePermission('evidence:create', action.careHomeId);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.actions.people(action.careHomeId, 'manager').then(setManagers).catch(() => undefined);
    services.actions.people(action.careHomeId, 'staff').then(setStaff).catch(() => undefined);
  }, [action.careHomeId]);

  async function save() {
    if (form.title.trim().length < 3) return setError('Give the action a short title.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, trainingStaffIds };
      if (!form.managerId) delete payload['managerId'];
      await services.actions.update(action.id, payload);
      toast('Action updated.');
      onSaved();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  const managerOptions = managers.some((person) => person.id === action.managerId) || !action.managerId ? managers : [...managers, { id: action.managerId, displayName: action.managerName ?? 'Current manager' }];
  return (
    <SideSlider title={`Edit ${action.reference}`} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextField label="What needs to be put right?" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} rows={3} />
      <div className="form-grid">
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={RISK_LEVEL_OPTIONS} />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} />
      </div>
      <SelectField label="Responsible manager" value={form.managerId} onChange={set('managerId')} placeholder="Keep as it is" options={managerOptions.map((person) => ({ value: person.id, label: person.displayName }))} />
      <TextAreaField label="Root cause" value={form.rootCause} onChange={set('rootCause')} rows={2} />
      <TextAreaField label="Action plan" value={form.actionPlan} onChange={set('actionPlan')} rows={3} hint="One step per line. Each line becomes a tick box." />
      <TextAreaField label="How will it be verified?" value={form.verificationRequirements} onChange={set('verificationRequirements')} rows={2} hint="One check per line." />
      <MultiSelectField label="Staff training required" options={staff.map((person) => ({ value: person.id, label: person.displayName }))} value={trainingStaffIds} onChange={setTrainingStaffIds} placeholder="No training needed" />
      <AttachmentsPanel entityType="CorrectiveAction" entityId={action.id} careHomeId={action.careHomeId} canEdit={canAddEvidence && !['VERIFIED', 'SUBMITTED'].includes(action.status)} />
    </SideSlider>
  );
}
