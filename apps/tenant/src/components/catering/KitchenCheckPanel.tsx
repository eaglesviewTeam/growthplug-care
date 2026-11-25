'use client';

import { useState } from 'react';
import { KITCHEN_CHECK_LABELS, KITCHEN_TEMPERATURE_LIMITS, TEMPERATURE_CHECK_TYPES, type KitchenCheckType } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_KITCHEN_CHECK_FORM, KITCHEN_CHECK_OPTIONS, TEMPERATURE_HINTS } from '../../constants/catering';
import type { KitchenCheckForm } from '../../interfaces/catering.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface KitchenCheckPanelProps {
  onRecorded: () => void;
}

/** Whether a reading is inside the safe range, so the person sees the result before saving. */
function liveVerdict(type: KitchenCheckType, raw: string): 'safe' | 'unsafe' | null {
  if (!TEMPERATURE_CHECK_TYPES.includes(type) || raw.trim() === '' || Number.isNaN(Number(raw))) return null;
  const value = Number(raw);
  const limits = KITCHEN_TEMPERATURE_LIMITS[type as keyof typeof KITCHEN_TEMPERATURE_LIMITS] as { min?: number; max?: number };
  if (limits.min !== undefined && value < limits.min) return 'unsafe';
  if (limits.max !== undefined && value > limits.max) return 'unsafe';
  return 'safe';
}

/** Quick entry for kitchen checks, built for a kitchen: a big number box and the safe range beside it. */
export function KitchenCheckPanel({ onRecorded }: KitchenCheckPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState<KitchenCheckForm>({ ...EMPTY_KITCHEN_CHECK_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : '') });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const type = form.checkType as KitchenCheckType;
  const isTemperature = TEMPERATURE_CHECK_TYPES.includes(type);
  const verdict = liveVerdict(type, form.valueNumber);
  const failing = isTemperature ? verdict === 'unsafe' : !form.passed;
  const set = (key: keyof KitchenCheckForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!form.careHomeId) return setError('Choose the care home.');
    if (isTemperature && verdict === null) return setError('Enter the temperature you read.');
    if (failing && form.correctiveAction.trim().length < 3) return setError('This did not pass. Say what you did about it.');
    setBusy(true);
    setError('');
    try {
      const saved = await services.catering.recordKitchenCheck({
        careHomeId: form.careHomeId,
        checkType: form.checkType,
        equipment: form.equipment.trim() || undefined,
        ...(isTemperature ? { valueNumber: Number(form.valueNumber) } : { passed: form.passed }),
        notes: form.notes.trim() || undefined,
        correctiveAction: form.correctiveAction.trim() || undefined,
      });
      toast(saved.passed ? `${KITCHEN_CHECK_LABELS[type]} recorded.` : 'Recorded as failed. The kitchen leads have been told.', saved.passed ? 'info' : 'error');
      setForm((current) => ({ ...EMPTY_KITCHEN_CHECK_FORM, careHomeId: current.careHomeId, checkType: current.checkType }));
      onRecorded();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <h3 style={{ marginTop: 0 }}>Record a check</h3>
      {error ? <div className="alert r" role="alert" style={{ marginBottom: '1rem' }}>{error}</div> : null}
      <div className="form-grid">
        <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />
        <SelectField label="Which check" value={form.checkType} onChange={set('checkType')} options={KITCHEN_CHECK_OPTIONS} />
      </div>
      {isTemperature ? (
        <div className="form-grid">
          <div className="field">
            <label htmlFor="kitchen-reading">Temperature (°C) *</label>
            <input id="kitchen-reading" type="number" inputMode="decimal" step="0.1" value={form.valueNumber} onChange={(event) => set('valueNumber')(event.target.value)} style={{ fontSize: '1.6rem', minHeight: 60, textAlign: 'center' }} aria-describedby="kitchen-reading-hint" />
            <span className="hint" id="kitchen-reading-hint">{TEMPERATURE_HINTS[form.checkType]}</span>
            {verdict ? <div className={`alert ${verdict === 'safe' ? 'g' : 'r'}`} role="status" style={{ marginTop: '.5rem' }}>{verdict === 'safe' ? '✓ Safe' : '✕ Outside the safe range'}</div> : null}
          </div>
          <TextField label="Which fridge, freezer or unit" value={form.equipment} onChange={set('equipment')} placeholder="e.g. Main fridge" />
        </div>
      ) : (
        <>
          <TextField label="Equipment or area (optional)" value={form.equipment} onChange={set('equipment')} />
          <CheckboxField label="Everything was as it should be" checked={form.passed} onChange={(checked) => setForm((current) => ({ ...current, passed: checked }))} />
        </>
      )}
      {failing ? <TextAreaField label="What did you do about it? *" value={form.correctiveAction} onChange={set('correctiveAction')} rows={2} hint="For example moved the food, called the engineer, threw it away." /> : null}
      <TextAreaField label="Notes (optional)" value={form.notes} onChange={set('notes')} rows={2} />
      <button type="button" className="btn primary" style={{ minHeight: 52, width: '100%', fontSize: '1.05rem' }} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save the check'}</button>
    </div>
  );
}
