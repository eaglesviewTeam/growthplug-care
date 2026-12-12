'use client';

import { useEffect, useState } from 'react';
import { DOSE_OUTCOME_LABELS } from '@growthplug-care/shared-types';
import type { DoseOutcome } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { DOSE_OUTCOME_OPTIONS, DOSE_REASON_OPTIONS, MEDICATION_DISCLAIMER } from '../../../constants/medication-administration';
import type { RecordDosePanelProps } from '../../../interfaces/medication-administration.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** Record what happened to one scheduled dose, or correct a record that is already there. */
export function RecordDosePanel({ dose, correcting, canAddLateEntry, onClose, onSaved }: RecordDosePanelProps) {
  const [outcome, setOutcome] = useState<DoseOutcome>(dose.record?.outcome ?? 'GIVEN');
  const [reason, setReason] = useState(dose.record?.reason ?? '');
  const [note, setNote] = useState('');
  const [doseGiven, setDoseGiven] = useState(dose.dose ?? '');
  const [witnessUserId, setWitnessUserId] = useState('');
  const [witnesses, setWitnesses] = useState<{ id: string; name: string }[]>([]);
  const [correctionReason, setCorrectionReason] = useState('');
  const [lateEntry, setLateEntry] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const needsWitness = dose.requiresWitness && outcome === 'GIVEN';

  useEffect(() => {
    if (dose.requiresWitness) services.careMedication.witnesses(dose.careHomeId).then(setWitnesses).catch(() => setWitnesses([]));
  }, [dose.requiresWitness, dose.careHomeId]);

  async function save() {
    setBusy(true);
    setError('');
    const body = { scheduleId: dose.scheduleId, dueAt: dose.dueAt, outcome, reason: outcome === 'GIVEN' ? undefined : reason || undefined, note: note || undefined, doseGiven: outcome === 'GIVEN' ? doseGiven || undefined : undefined, witnessUserId: needsWitness ? witnessUserId || undefined : undefined, isLateEntry: lateEntry || undefined, deviceInfo: typeof navigator === 'undefined' ? undefined : navigator.userAgent.slice(0, 280) };
    try {
      if (correcting && dose.record) await services.careMedication.correct(dose.record.id, { ...body, correctionReason });
      else await services.careMedication.record(body);
      toast(correcting ? 'Correction added.' : `${DOSE_OUTCOME_LABELS[outcome]}.`);
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={correcting ? 'Correct this record' : 'Record this dose'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : correcting ? 'Add correction' : 'Save'}</button></>}>
      <p style={{ marginTop: 0 }}><strong>{dose.medicationName}</strong>{dose.dose ? `, ${dose.dose}` : ''}{dose.route ? ` (${dose.route})` : ''}<br />{dose.residentName} · due {formatDateTime(dose.dueAt)}</p>
      <p className="muted small-text">{MEDICATION_DISCLAIMER}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="What happened" value={outcome} onChange={(value) => setOutcome(value as DoseOutcome)} options={DOSE_OUTCOME_OPTIONS} />
        {outcome === 'GIVEN' ? <TextField label="Dose given" value={doseGiven} onChange={setDoseGiven} /> : <SelectField label="Why" value={reason} onChange={setReason} options={DOSE_REASON_OPTIONS} placeholder="Choose a reason" required />}
        {needsWitness ? <SelectField label="Checked by" value={witnessUserId} onChange={setWitnessUserId} options={witnesses.map((person) => ({ value: person.id, label: person.name }))} placeholder="Choose who checked it" hint="A second person must check this medicine." required /> : null}
        <TextAreaField label="Note" value={note} onChange={setNote} rows={3} hint="Needed if the dose is late, or the reason is something else." />
        {correcting ? <TextAreaField label="Why is this being corrected?" value={correctionReason} onChange={setCorrectionReason} rows={2} required /> : null}
        {canAddLateEntry && !correcting ? <CheckboxField label="This is a late entry for a dose given earlier" checked={lateEntry} onChange={setLateEntry} /> : null}
      </div>
    </SideSlider>
  );
}
