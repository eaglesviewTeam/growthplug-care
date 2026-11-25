'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { AssetSummary, MaintenanceScheduleView, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_SCHEDULE_FORM, FREQUENCY_OPTIONS, WORK_ORDER_PRIORITY_OPTIONS } from '../../constants/maintenance';
import type { ScheduleFormValues } from '../../interfaces/maintenance.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface SchedulePanelProps {
  schedule?: MaintenanceScheduleView;
  onClose: () => void;
  onSaved: () => void;
}

/** Sets up planned maintenance: what is checked, how often and who does it. */
export function SchedulePanel({ schedule, onClose, onSaved }: SchedulePanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canViewUsers = usePermission('user:view');
  const canViewAssets = usePermission('asset:view');
  const [form, setForm] = useState<ScheduleFormValues>(
    schedule
      ? { careHomeId: schedule.careHomeId, assetId: schedule.assetId ?? '', title: schedule.title, description: schedule.description ?? '', frequencyDays: String(schedule.frequencyDays), nextDueAt: schedule.nextDueAt.slice(0, 10), assigneeId: schedule.assigneeId ?? '', priority: schedule.priority, checklist: schedule.checklist.map((line) => line.text).join('\n') }
      : { ...EMPTY_SCHEDULE_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : '') },
  );
  const [people, setPeople] = useState<UserView[]>([]);
  const [assets, setAssets] = useState<AssetSummary[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof ScheduleFormValues) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);
  useEffect(() => {
    if (!canViewAssets || !form.careHomeId) return setAssets([]);
    services.assets.list({ careHomeId: form.careHomeId, limit: 100 }).then((result) => setAssets(result.data)).catch(() => setAssets([]));
  }, [canViewAssets, form.careHomeId]);

  async function save() {
    const found = validateFields({ ...form }, { careHomeId: [rules.required('The care home')], title: [rules.minLength(3, 'The title')], nextDueAt: [rules.required('The first due date')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    const checklist = form.checklist.split('\n').map((line) => line.trim()).filter(Boolean).map((text) => ({ text }));
    setBusy(true);
    try {
      const common = { title: form.title, description: form.description, frequencyDays: Number(form.frequencyDays), nextDueAt: form.nextDueAt, priority: form.priority, checklist };
      if (schedule) await services.maintenance.updateSchedule(schedule.id, { ...common, assigneeId: form.assigneeId });
      else await services.maintenance.createSchedule({ ...common, careHomeId: form.careHomeId, ...(form.assetId ? { assetId: form.assetId } : {}), ...(form.assigneeId ? { assigneeId: form.assigneeId } : {}) });
      toast(schedule ? 'Schedule saved.' : 'Schedule created.');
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
      title={schedule ? 'Edit planned maintenance' : 'Plan some maintenance'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>A job is raised for the team each time this comes due. The next date moves on once the job is completed.</p>
      {schedule ? <p><strong>{schedule.careHomeName}</strong>{schedule.assetName ? ` · ${schedule.assetName}` : ''}</p> : (
        <>
          <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required />
          {canViewAssets ? <SelectField label="Which asset? (optional)" value={form.assetId} onChange={set('assetId')} options={assets.map((asset) => ({ value: asset.id, label: `${asset.name} (${asset.reference})` }))} placeholder="Covers the whole home" /> : null}
        </>
      )}
      <TextField label="What is being done?" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Monthly hoist safety check" autoComplete="off" />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} rows={2} />
      <div className="form-grid">
        <SelectField label="How often?" value={form.frequencyDays} onChange={set('frequencyDays')} options={FREQUENCY_OPTIONS} />
        <TextField label={schedule ? 'Next due' : 'First due'} type="date" value={form.nextDueAt} onChange={set('nextDueAt')} error={errors['nextDueAt']} required />
      </div>
      <div className="form-grid">
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={WORK_ORDER_PRIORITY_OPTIONS} />
        {canViewUsers ? <SelectField label="Who does it?" value={form.assigneeId} onChange={set('assigneeId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Decide each time" /> : null}
      </div>
      <TextAreaField label="Checklist" value={form.checklist} onChange={set('checklist')} rows={5} hint="One check per line. Each job gets a copy to tick off." />
    </SideSlider>
  );
}
