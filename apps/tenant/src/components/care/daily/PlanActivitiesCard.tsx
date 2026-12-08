'use client';

import { useEffect, useState } from 'react';
import { MultiSelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { WEEKDAY_LABELS, type CareActivityView } from '@growthplug-care/shared-types';
import { EMPTY_ACTIVITY, WEEKDAY_OPTIONS } from '../../../constants/care-daily';
import type { PlanActivitiesCardProps } from '../../../interfaces/care-daily.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

const daysText = (days: number[]) => (days.length === 7 ? 'Every day' : days.map((day) => WEEKDAY_LABELS[day].slice(0, 3)).join(', '));

/** The daily activities this plan prescribes. They can be changed only while the plan is a draft. */
export function PlanActivitiesCard({ planId, editable }: PlanActivitiesCardProps) {
  const [rows, setRows] = useState<CareActivityView[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ACTIVITY);
  const [error, setError] = useState('');

  useEffect(() => {
    services.careDaily.activities(planId).then(setRows).catch(() => setRows([]));
  }, [planId]);

  const open = (row?: CareActivityView) => {
    setForm(row ? { title: row.title, instructions: row.instructions ?? '', dueTime: row.dueTime ?? '', days: row.days.map(String) } : EMPTY_ACTIVITY);
    setEditing(row?.id ?? 'new');
    setError('');
  };

  async function save() {
    try {
      const data = { title: form.title, instructions: form.instructions, ...(form.dueTime ? { dueTime: form.dueTime } : {}), days: form.days.map(Number) };
      setRows(await services.careDaily.saveActivity(planId, data, editing === 'new' ? undefined : editing!));
      setEditing(null);
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  async function remove(id: string) {
    try {
      await services.careDaily.removeActivity(planId, id);
      setRows(rows.filter((row) => row.id !== id));
    } catch (failure) {
      toast(messageOf(failure), 'error');
    }
  }

  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Daily activities</h3>{editable ? <button type="button" className="btn small" onClick={() => open()}>Add activity</button> : null}</div>
      {!rows.length ? <p className="muted">No daily activities are prescribed by this plan.</p> : null}
      <ul className="timeline">
        {rows.map((row) => (
          <li key={row.id} className="row between">
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="cell-title">{row.title}</div>
              <div className="cell-sub">{daysText(row.days)}{row.dueTime ? ` · by ${row.dueTime}` : ''}{row.instructions ? ` · ${row.instructions}` : ''}</div>
            </div>
            {editable ? <div className="row"><button type="button" className="btn small" onClick={() => open(row)}>Edit</button><button type="button" className="btn small danger" onClick={() => remove(row.id)}>Remove</button></div> : null}
          </li>
        ))}
      </ul>
      {editing ? (
        <SideSlider title={editing === 'new' ? 'New daily activity' : 'Edit activity'} open onClose={() => setEditing(null)} footer={<><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn primary" onClick={save}>Save</button></>}>
          {error ? <div className="alert r" role="alert">{error}</div> : null}
          <TextField label="Activity" value={form.title} onChange={(title) => setForm({ ...form, title })} placeholder="For example: help with bathing" required />
          <TextField label="Do it by (24-hour time, optional)" value={form.dueTime} onChange={(dueTime) => setForm({ ...form, dueTime })} placeholder="09:30" />
          <MultiSelectField label="On which days" options={WEEKDAY_OPTIONS} value={form.days} onChange={(days) => setForm({ ...form, days })} />
          <TextAreaField label="Instructions" value={form.instructions} onChange={(instructions) => setForm({ ...form, instructions })} rows={4} />
        </SideSlider>
      ) : null}
    </div>
  );
}
