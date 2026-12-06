'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { MultiSelectField, SelectField, SideSlider, TextAreaField, TextField, toast, type SelectOption } from '@growthplug-care/shared-ui';
import type { RotaShiftType, ShiftTemplateView } from '@growthplug-care/shared-types';
import { WEEKDAY_OPTIONS } from '../../constants/care-daily';
import { EMPTY_SHIFT, SHIFT_PRESETS, SHIFT_TYPE_OPTIONS } from '../../constants/rota';
import type { ShiftPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

export function ShiftPanel({ careHomeId, shift, onClose, onSaved }: ShiftPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState(() =>
    shift
      ? { ...EMPTY_SHIFT, careHomeId: shift.careHomeId, date: shift.shiftDate, userId: shift.userId ?? '', shiftType: shift.shiftType as string, startTime: shift.startTime, endTime: shift.endTime, breakMinutes: String(shift.breakMinutes), requiredSkills: shift.requiredSkills.join(', '), residentIds: shift.residentIds, departmentId: shift.departmentId ?? '', notes: shift.notes ?? '' }
      : { ...EMPTY_SHIFT, careHomeId },
  );
  const canLink = usePermission('clinical:assign', form.careHomeId || undefined);
  const [staff, setStaff] = useState<SelectOption[]>([]);
  const [residents, setResidents] = useState<SelectOption[]>([]);
  const [departments, setDepartments] = useState<SelectOption[]>([]);
  const [templates, setTemplates] = useState<ShiftTemplateView[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!form.careHomeId) return;
    services.rota.staff(form.careHomeId).then((rows) => setStaff(rows.map((row) => ({ value: row.id, label: row.name })))).catch((failure) => setError(messageOf(failure)));
    services.rotaStaffing.templates(form.careHomeId).then(setTemplates).catch(() => setTemplates([]));
    services.departments.list({ ...OPTIONS_QUERY, careHomeId: form.careHomeId }).then((result) => setDepartments(result.data.filter((row) => row.careHomeId === form.careHomeId).map((row) => ({ value: row.id, label: row.name })))).catch(() => setDepartments([]));
    if (canLink) services.care.residents({ ...OPTIONS_QUERY, careHomeId: form.careHomeId }).then((result) => setResidents(result.data.map((row) => ({ value: row.id, label: row.name })))).catch(() => setResidents([]));
  }, [form.careHomeId, canLink]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError('');
    try {
      toast(await action());
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  function save() {
    const details = { startTime: form.startTime, endTime: form.endTime, breakMinutes: Number(form.breakMinutes || 0), shiftType: form.shiftType, requiredSkills: form.requiredSkills.split(',').map((skill) => skill.trim()).filter(Boolean), residentIds: form.residentIds, notes: form.notes, date: form.date, ...(form.departmentId ? { departmentId: form.departmentId } : {}) };
    return run(async () => {
      if (shift) {
        await services.rota.updateShift(shift.id, { ...details, ...(form.userId ? { userId: form.userId } : {}) });
        return 'Shift saved.';
      }
      const result = await services.rota.createShifts({ ...details, careHomeId: form.careHomeId, userIds: form.userIds, ...(form.repeatUntil ? { repeatUntil: form.repeatUntil, weekdays: form.weekdays.map(Number) } : {}) });
      return result.skipped.length ? `${result.created} added. Left out: ${result.skipped.slice(0, 3).join(' ')}` : `${result.created} added as draft.`;
    });
  }

  function applyTemplate(id: string) {
    const template = templates.find((row) => row.id === id);
    if (template) setForm({ ...form, shiftType: template.shiftType, startTime: template.startTime, endTime: template.endTime, breakMinutes: String(template.breakMinutes), requiredSkills: template.requiredSkills.join(', ') });
  }

  return (
    <SideSlider
      title={shift ? 'Change shift' : 'Add shifts'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Close</button>{shift ? <button type="button" className="btn danger" disabled={busy} onClick={() => run(async () => { await services.rota.cancelShift(shift.id); return 'Shift cancelled.'; })}>Cancel shift</button> : null}<button type="button" className="btn primary" disabled={busy || !form.careHomeId || !form.date} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!shift ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required /> : null}
      {shift ? <SelectField label="Staff member" value={form.userId} onChange={set('userId')} options={[{ value: '', label: 'Unfilled' }, ...staff]} /> : <MultiSelectField label="Staff (leave empty for an unfilled shift)" options={staff} value={form.userIds} onChange={set('userIds')} />}
      {templates.length ? <SelectField label="Start from a template" value="" onChange={applyTemplate} options={templates.map((row) => ({ value: row.id, label: `${row.name} ${row.startTime}–${row.endTime}` }))} placeholder="Choose a template" /> : null}
      {departments.length ? <SelectField label="Department or unit" value={form.departmentId} onChange={set('departmentId')} options={[{ value: '', label: 'None' }, ...departments]} /> : null}
      <SelectField label="Shift type" value={form.shiftType} onChange={(type) => setForm({ ...form, shiftType: type, ...SHIFT_PRESETS[type as RotaShiftType] })} options={SHIFT_TYPE_OPTIONS} />
      <TextField label="Date" type="date" value={form.date} onChange={set('date')} required />
      <TextField label="Starts (24-hour)" value={form.startTime} onChange={set('startTime')} required />
      <TextField label="Ends (24-hour)" value={form.endTime} onChange={set('endTime')} required />
      <TextField label="Unpaid break (minutes)" type="number" value={form.breakMinutes} onChange={set('breakMinutes')} />
      {!shift ? <TextField label="Repeat until (optional)" type="date" value={form.repeatUntil} onChange={set('repeatUntil')} /> : null}
      {!shift && form.repeatUntil ? <MultiSelectField label="On which days (empty means every day)" options={WEEKDAY_OPTIONS} value={form.weekdays} onChange={set('weekdays')} /> : null}
      <TextField label="Required skills or training, separated by commas" value={form.requiredSkills} onChange={set('requiredSkills')} />
      {canLink ? <MultiSelectField label="Residents covered on this shift" options={residents} value={form.residentIds} onChange={set('residentIds')} /> : null}
      <TextAreaField label="Instructions" value={form.notes} onChange={set('notes')} rows={3} />
    </SideSlider>
  );
}
