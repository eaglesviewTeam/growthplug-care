'use client';

import { useEffect, useState } from 'react';
import type { ShiftTemplateView } from '@growthplug-care/shared-types';
import { SelectField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_TEMPLATE, SHIFT_TYPE_OPTIONS } from '../../constants/rota';
import type { SetupCardProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function TemplatesCard({ careHomeId }: SetupCardProps) {
  const [rows, setRows] = useState<ShiftTemplateView[]>([]);
  const [form, setForm] = useState(EMPTY_TEMPLATE);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const load = () => services.rotaStaffing.templates(careHomeId).then(setRows);

  useEffect(() => {
    load().catch((failure) => toast(messageOf(failure), 'error'));
  }, [careHomeId]);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await load();
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  const add = () => run(async () => {
    await services.rotaStaffing.saveTemplate(careHomeId, { ...form, breakMinutes: Number(form.breakMinutes || 0), requiredSkills: form.requiredSkills.split(',').map((value) => value.trim()).filter(Boolean) });
    setForm(EMPTY_TEMPLATE);
  });

  return (
    <section className="card">
      <h3 style={{ marginTop: 0 }}>Shift templates</h3>
      {!rows.length ? <button type="button" className="btn" onClick={() => run(() => services.rotaStaffing.addStandardTemplates(careHomeId))}>Add the standard shifts</button> : null}
      <ul className="timeline">
        {rows.map((row) => (
          <li key={row.id} className="row between">
            <div style={{ flex: 1, minWidth: 180 }}><div className="cell-title">{row.name} · {row.startTime}–{row.endTime}</div><div className="cell-sub">{[`${row.breakMinutes} min break`, row.requiredSkills.join(', ')].filter(Boolean).join(' · ')}</div></div>
            <button type="button" className="btn small" onClick={() => run(() => services.rotaStaffing.removeTemplate(careHomeId, row.id))}>Remove</button>
          </li>
        ))}
      </ul>
      <TextField label="Template name" value={form.name} onChange={set('name')} />
      <SelectField label="Shift type" value={form.shiftType} onChange={set('shiftType')} options={SHIFT_TYPE_OPTIONS} />
      <TextField label="Starts (24-hour)" value={form.startTime} onChange={set('startTime')} />
      <TextField label="Ends (24-hour)" value={form.endTime} onChange={set('endTime')} />
      <TextField label="Break (minutes)" type="number" value={form.breakMinutes} onChange={set('breakMinutes')} />
      <TextField label="Required skills, separated by commas" value={form.requiredSkills} onChange={set('requiredSkills')} />
      <button type="button" className="btn primary" onClick={add} disabled={form.name.trim().length < 2}>Add template</button>
    </section>
  );
}
