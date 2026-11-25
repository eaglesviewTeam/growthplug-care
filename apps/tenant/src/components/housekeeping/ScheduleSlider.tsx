'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { CleaningScheduleView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { FREQUENCY_OPTIONS } from '../../constants/housekeeping';
import type { ScheduleForm } from '../../interfaces/housekeeping.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { ChecklistEditor } from './ChecklistEditor';

interface ScheduleSliderProps {
  schedule?: CleaningScheduleView;
  onClose: () => void;
  onSaved: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Sets up a repeating cleaning round, or changes one. The system creates each check when it falls due. */
export function ScheduleSlider({ schedule, onClose, onSaved }: ScheduleSliderProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState<ScheduleForm>({
    careHomeId: schedule?.careHomeId ?? (contextHomeId || (homes.length === 1 ? homes[0].id : '')),
    area: schedule?.area ?? '',
    title: schedule?.title ?? '',
    frequencyDays: String(schedule?.frequencyDays ?? 1),
    assigneeId: schedule?.assigneeId ?? '',
    firstDueAt: today(),
    lines: schedule?.checklist.map((item) => ({ label: item.label, critical: item.critical })) ?? [{ label: '', critical: false }],
  });
  const [running, setRunning] = useState(schedule?.isActive ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof ScheduleForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    const found = validateFields({ careHomeId: form.careHomeId, area: form.area, title: form.title }, { careHomeId: [rules.required('The care home')], area: [rules.minLength(2, 'The area')], title: [rules.minLength(2, 'The name of the round')] });
    const lines = form.lines.map((line) => ({ label: line.label.trim(), critical: line.critical })).filter((line) => line.label);
    if (!lines.length) found['lines'] = 'Add at least one line to check.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { area: form.area.trim(), title: form.title.trim(), frequencyDays: Number(form.frequencyDays), checklist: lines };
      if (schedule) await services.housekeeping.updateSchedule(schedule.id, { ...body, ...(form.assigneeId ? { assigneeId: form.assigneeId } : { clearAssignee: true }), isActive: running });
      else await services.housekeeping.createSchedule({ ...body, careHomeId: form.careHomeId, assigneeId: form.assigneeId || undefined, firstDueAt: new Date(`${form.firstDueAt}T00:00:00Z`).toISOString() });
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
      title={schedule ? 'Change cleaning schedule' : 'New cleaning schedule'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save schedule'}</button></>}
    >
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required disabled={!!schedule} />
      <TextField label="Area" value={form.area} onChange={set('area')} error={errors['area']} placeholder="e.g. Communal lounge" required />
      <TextField label="Name of the round" value={form.title} onChange={set('title')} error={errors['title']} placeholder="e.g. Daily communal area clean" required />
      <div className="form-grid">
        <SelectField label="How often" value={form.frequencyDays} onChange={set('frequencyDays')} options={FREQUENCY_OPTIONS} />
        {schedule ? null : <TextField label="First due" type="date" value={form.firstDueAt} onChange={set('firstDueAt')} />}
      </div>
      {canViewUsers ? <SelectField label="Who does it" value={form.assigneeId} onChange={set('assigneeId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Anyone on the team" hint="Only people who can do cleaning checks in this home are accepted." /> : null}
      {schedule ? <CheckboxField label="This round is running (untick to pause it)" checked={running} onChange={setRunning} /> : null}
      <ChecklistEditor lines={form.lines} onChange={(lines) => setForm((current) => ({ ...current, lines }))} error={errors['lines']} />
    </SideSlider>
  );
}
