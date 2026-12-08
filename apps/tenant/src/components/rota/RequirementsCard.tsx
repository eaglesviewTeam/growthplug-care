'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { ROTA_SHIFT_TYPE_LABELS, type StaffingRequirements } from '@growthplug-care/shared-types';
import { SelectField, TextAreaField, TextField, toast, type SelectOption } from '@growthplug-care/shared-ui';
import { EMPTY_REQUIREMENT, SHIFT_TYPE_OPTIONS } from '../../constants/rota';
import type { SetupCardProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function RequirementsCard({ careHomeId }: SetupCardProps) {
  const [data, setData] = useState<StaffingRequirements | null>(null);
  const [departments, setDepartments] = useState<SelectOption[]>([]);
  const [form, setForm] = useState(EMPTY_REQUIREMENT);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const load = () => services.rotaStaffing.requirements(careHomeId).then(setData);

  useEffect(() => {
    load().catch((failure) => toast(messageOf(failure), 'error'));
    services.departments.list({ ...OPTIONS_QUERY, careHomeId }).then((result) => setDepartments(result.data.filter((row) => row.careHomeId === careHomeId).map((row) => ({ value: row.id, label: row.name })))).catch(() => setDepartments([]));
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
    await services.rotaStaffing.saveRequirement(careHomeId, { shiftType: form.shiftType, minimumStaff: Number(form.minimumStaff || 0), requiredSkills: form.requiredSkills.split(',').map((value) => value.trim()).filter(Boolean), ...(form.departmentId ? { departmentId: form.departmentId } : {}), ...(form.rationale ? { rationale: form.rationale } : {}) });
    setForm(EMPTY_REQUIREMENT);
  });

  return (
    <section className="card">
      <h3 style={{ marginTop: 0 }}>Minimum staffing</h3>
      <p className="muted small-text">{data ? `${data.residents} residents live here now. ` : ''}Set figures from residents' needs and your judgement, and review them when care needs change.</p>
      <ul className="timeline">
        {data?.requirements.map((row) => (
          <li key={row.id} className="row between">
            <div style={{ flex: 1, minWidth: 180 }}><div className="cell-title">{ROTA_SHIFT_TYPE_LABELS[row.shiftType]}{row.departmentName ? ` · ${row.departmentName}` : ''}: at least {row.minimumStaff}</div><div className="cell-sub">{[row.requiredSkills.join(', '), row.rationale].filter(Boolean).join(' · ')}</div></div>
            <button type="button" className="btn small" onClick={() => run(() => services.rotaStaffing.removeRequirement(careHomeId, row.id))}>Remove</button>
          </li>
        ))}
      </ul>
      <SelectField label="Shift type" value={form.shiftType} onChange={set('shiftType')} options={SHIFT_TYPE_OPTIONS} />
      {departments.length ? <SelectField label="Department or unit" value={form.departmentId} onChange={set('departmentId')} options={[{ value: '', label: 'The whole home' }, ...departments]} /> : null}
      <TextField label="Fewest staff" type="number" value={form.minimumStaff} onChange={set('minimumStaff')} />
      <TextField label="Skills at least one person needs, separated by commas" value={form.requiredSkills} onChange={set('requiredSkills')} />
      <TextAreaField label="Why this figure (optional)" value={form.rationale} onChange={set('rationale')} rows={2} />
      <button type="button" className="btn primary" onClick={add}>Add requirement</button>
    </section>
  );
}
