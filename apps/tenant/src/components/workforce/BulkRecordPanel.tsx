'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { WorkforceRow } from '@growthplug-care/shared-types';
import { SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { CourseSelect } from './CourseSelect';

const today = () => new Date().toISOString().slice(0, 10);

/** Records one course for everyone who attended, for example a classroom session. */
export function BulkRecordPanel({ onClose, onRecorded }: { onClose: () => void; onRecorded: () => void }) {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [people, setPeople] = useState<WorkforceRow[]>([]);
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [form, setForm] = useState({ courseId: '', completedAt: today(), expiresAt: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      services.workforce.list({ ...OPTIONS_QUERY, search, careHomeId, status: 'ACTIVE' }).then((result) => setPeople(result.data)).catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, careHomeId]);

  const toggle = (id: string) => setChosen((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  async function save() {
    if (!form.courseId) return setError('Choose the course.');
    if (!chosen.size) return setError('Choose at least one person.');
    setBusy(true);
    try {
      const result = await services.workforce.recordTrainingForMany({ userIds: [...chosen], courseId: form.courseId, completedAt: form.completedAt, expiresAt: form.expiresAt || undefined });
      toast(`Training recorded for ${result.recorded} ${result.recorded === 1 ? 'person' : 'people'}.`);
      onRecorded();
      onClose();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Record training for several people"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : `Record for ${chosen.size || 'selected'}`}</button></>}
    >
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <CourseSelect value={form.courseId} onChange={(id) => setForm((current) => ({ ...current, courseId: id }))} />
      <div className="form-grid">
        <TextField label="Date completed" type="date" value={form.completedAt} onChange={(value) => setForm((current) => ({ ...current, completedAt: value }))} required />
        <TextField label="Expires (optional)" type="date" value={form.expiresAt} onChange={(value) => setForm((current) => ({ ...current, expiresAt: value }))} />
      </div>
      <TextField label="Find people" value={search} onChange={setSearch} placeholder="Type a name…" />
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 320, overflow: 'auto' }}>
        {people.map((person) => (
          <li key={person.id}>
            <label style={{ display: 'flex', gap: '.6rem', alignItems: 'center', minHeight: 44 }}>
              <input type="checkbox" checked={chosen.has(person.id)} onChange={() => toggle(person.id)} />
              <span>{person.name}<span className="cell-sub"> · {person.jobTitle ?? 'No job title'}</span></span>
            </label>
          </li>
        ))}
        {!people.length ? <li className="muted">No one matches.</li> : null}
      </ul>
    </SideSlider>
  );
}
