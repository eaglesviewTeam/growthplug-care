'use client';

import { useEffect, useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { DrillPerson, PreparednessCheckSummary } from '@growthplug-care/shared-types';
import { CHECK_OUTCOME_OPTIONS } from '../../constants/continuity';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

const today = () => new Date().toISOString().slice(0, 10);

/** Records the result of a drill or test. A failed one is repeated sooner, and a corrective action can be raised. */
export function RecordCheckPanel({ check, onClose, onRecorded }: { check: PreparednessCheckSummary; onClose: () => void; onRecorded: () => void }) {
  const canRaise = usePermission('correctiveAction:create', check.careHomeId);
  const [form, setForm] = useState({ performedAt: today(), outcome: 'PASS', notes: '', issues: '', participants: '' });
  const [raise, setRaise] = useState(false);
  const [staff, setStaff] = useState<DrillPerson[] | null>(null);
  // Everyone starts as having taken part: the person recording unticks those who did not.
  const [absent, setAbsent] = useState<string[]>([]);
  useEffect(() => {
    services.continuity.checkPeople(check.id).then(setStaff).catch(() => setStaff([]));
  }, [check.id]);
  const toggle = (id: string) => setAbsent((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const failed = form.outcome === 'FAIL';

  async function save() {
    if (failed && !form.issues.trim()) return toast('Describe what went wrong so it can be put right.', 'error');
    setBusy(true);
    try {
      await services.continuity.recordCheck(check.id, {
        performedAt: new Date(`${form.performedAt}T12:00:00Z`).toISOString(),
        outcome: form.outcome,
        notes: form.notes.trim() || undefined,
        issues: form.issues.trim() || undefined,
        ...(staff?.length ? { attendedIds: staff.filter((person) => !absent.includes(person.id)).map((person) => person.id), absentIds: absent } : { participants: form.participants ? Number(form.participants) : undefined }),
        raiseAction: failed && raise ? true : undefined,
      });
      toast(failed ? 'Result recorded. It will come round again soon.' : 'Result recorded.');
      onRecorded();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={`Record: ${check.title}`}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Record the result'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>{check.careHomeName}</p>
      {check.steps ? <details style={{ marginBottom: '1rem' }}><summary style={{ fontWeight: 600, cursor: 'pointer' }}>Steps to follow</summary><p style={{ whiteSpace: 'pre-wrap', margin: '.5rem 0 0' }}>{check.steps}</p></details> : null}
      <div className="form-grid">
        <TextField label="Date it was done" type="date" value={form.performedAt} onChange={set('performedAt')} />
        <SelectField label="How did it go?" value={form.outcome} onChange={set('outcome')} options={CHECK_OUTCOME_OPTIONS} />
      </div>
      {staff === null ? <div className="skeleton" style={{ height: 44, marginBottom: '1rem' }} /> : staff.length ? (
        <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
          <legend style={{ fontWeight: 600 }}>Who took part?</legend>
          <p className="muted small-text" style={{ margin: '.2rem 0 .5rem' }}>{staff.length - absent.length} of {staff.length} took part. Tap anyone who did not, so it is recorded that they missed it.</p>
          <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
            {staff.map((person) => {
              const missed = absent.includes(person.id);
              return <button key={person.id} type="button" className={`btn small${missed ? '' : ' primary'}`} style={{ minHeight: 40 }} aria-pressed={!missed} onClick={() => toggle(person.id)} title={person.jobTitle ?? undefined}>{missed ? '✗ Missed · ' : '✓ '}{person.name}</button>;
            })}
          </div>
        </fieldset>
      ) : <TextField label="How many people took part? (optional)" type="number" value={form.participants} onChange={set('participants')} hint="No staff are assigned to this home, so names cannot be listed." />}
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
      {failed ? <TextAreaField label="What went wrong?" value={form.issues} onChange={set('issues')} rows={4} required /> : null}
      {failed && canRaise ? <CheckboxField label="Raise a corrective action to put it right" checked={raise} onChange={setRaise} /> : null}
    </SideSlider>
  );
}
