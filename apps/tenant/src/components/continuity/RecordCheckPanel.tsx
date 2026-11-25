'use client';

import { useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { PreparednessCheckSummary } from '@growthplug-care/shared-types';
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
        participants: form.participants ? Number(form.participants) : undefined,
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
      <div className="form-grid">
        <TextField label="Date it was done" type="date" value={form.performedAt} onChange={set('performedAt')} />
        <SelectField label="How did it go?" value={form.outcome} onChange={set('outcome')} options={CHECK_OUTCOME_OPTIONS} />
      </div>
      <TextField label="How many people took part? (optional)" type="number" value={form.participants} onChange={set('participants')} />
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={3} />
      {failed ? <TextAreaField label="What went wrong?" value={form.issues} onChange={set('issues')} rows={4} required /> : null}
      {failed && canRaise ? <CheckboxField label="Raise a corrective action to put it right" checked={raise} onChange={setRaise} /> : null}
    </SideSlider>
  );
}
