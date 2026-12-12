'use client';

import { useState } from 'react';
import { CheckboxField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { MEDICATION_DISCLAIMER } from '../../../constants/medication-administration';
import type { AsNeededPanelProps } from '../../../interfaces/medication-administration.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Give an as-needed medicine: why, what it did, and a warning if the limits would be passed. */
export function AsNeededPanel({ schedule, onClose, onSaved }: AsNeededPanelProps) {
  const [note, setNote] = useState('');
  const [doseGiven, setDoseGiven] = useState(schedule.dose ?? '');
  const [effect, setEffect] = useState('');
  const [warning, setWarning] = useState('');
  const [acknowledge, setAcknowledge] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.record({ scheduleId: schedule.id, outcome: 'GIVEN', note, doseGiven: doseGiven || undefined, effect: effect || undefined, acknowledgeWarnings: acknowledge || undefined });
      toast('Dose recorded.');
      onSaved();
      onClose();
    } catch (failure) {
      const message = messageOf(failure);
      if (/minimum gap|most allowed/.test(message)) setWarning(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Give as-needed medicine" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <p style={{ marginTop: 0 }}><strong>{schedule.medicationName}</strong>{schedule.dose ? `, ${schedule.dose}` : ''}<br />{schedule.residentName}</p>
      <p className="muted small-text">{MEDICATION_DISCLAIMER}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {warning ? <div className="alert a" role="alert">{warning}</div> : null}
      <div className="stack">
        <TextAreaField label="Why was it given?" value={note} onChange={setNote} rows={3} required />
        <TextField label="Dose given" value={doseGiven} onChange={setDoseGiven} />
        <TextField label="Effect afterwards (optional)" value={effect} onChange={setEffect} hint="You can add this later in a note." />
        {warning ? <CheckboxField label="I have read the warning and still need to give it" checked={acknowledge} onChange={setAcknowledge} /> : null}
      </div>
    </SideSlider>
  );
}
