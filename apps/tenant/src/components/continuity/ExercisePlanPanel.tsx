'use client';

import { useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ContinuityPlanDetail } from '@growthplug-care/shared-types';
import { CHECK_OUTCOME_OPTIONS } from '../../constants/continuity';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

const today = () => new Date().toISOString().slice(0, 10);

/** Records that a plan was walked through or tested, which resets when it is next due. */
export function ExercisePlanPanel({ plan, onClose, onDone }: { plan: ContinuityPlanDetail; onClose: () => void; onDone: (plan: ContinuityPlanDetail) => void }) {
  const canRaise = usePermission('correctiveAction:create', plan.careHomeId);
  const [form, setForm] = useState({ performedAt: today(), outcome: 'PASS', notes: '', nextTestDue: '' });
  const [raise, setRaise] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    setBusy(true);
    try {
      const updated = await services.continuity.exercisePlan(plan.id, {
        performedAt: new Date(`${form.performedAt}T12:00:00Z`).toISOString(),
        outcome: form.outcome,
        notes: form.notes.trim() || undefined,
        nextTestDue: form.nextTestDue ? new Date(`${form.nextTestDue}T12:00:00Z`).toISOString() : undefined,
        raiseAction: form.outcome === 'FAIL' && raise ? true : undefined,
      });
      toast('Test recorded.');
      onDone(updated);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Record a test of this plan"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Record the test'}</button></>}
    >
      <p className="muted small-text" style={{ marginTop: 0 }}>{plan.reference} · {plan.title}</p>
      <div className="form-grid">
        <TextField label="Date of the test" type="date" value={form.performedAt} onChange={set('performedAt')} />
        <SelectField label="How did it go?" value={form.outcome} onChange={set('outcome')} options={CHECK_OUTCOME_OPTIONS} />
      </div>
      <TextAreaField label="What happened?" value={form.notes} onChange={set('notes')} rows={4} />
      <TextField label="Test again on (optional)" type="date" value={form.nextTestDue} onChange={set('nextTestDue')} hint="Leave blank for one year from the test." />
      {form.outcome === 'FAIL' && canRaise && plan.careHomeId ? <CheckboxField label="Raise a corrective action to put the problems right" checked={raise} onChange={setRaise} /> : null}
    </SideSlider>
  );
}
