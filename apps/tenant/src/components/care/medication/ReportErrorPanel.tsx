'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { MEDICATION_ERROR_KIND_OPTIONS, MEDICATION_ERROR_SEVERITY_OPTIONS } from '../../../constants/medication-oversight';
import type { ReportErrorPanelProps } from '../../../interfaces/medication-oversight.interface';
import { services } from '../../../lib/api';
import { useResidentOptions } from '../../../lib/useResidentOptions';
import { messageOf } from '../../../lib/validation';

/** Report a medicine error so a senior can review it. */
export function ReportErrorPanel({ careHomeId, onClose, onSaved }: ReportErrorPanelProps) {
  const residents = useResidentOptions(careHomeId);
  const [residentId, setResidentId] = useState('');
  const [kind, setKind] = useState('WRONG_DOSE');
  const [severity, setSeverity] = useState('NO_HARM');
  const [occurredAt, setOccurredAt] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const resident = residents.find((row) => row.id === residentId);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careMedication.reportError({ careHomeId: resident?.careHomeId ?? careHomeId, residentId: residentId || undefined, kind, severity, occurredAt: new Date(occurredAt).toISOString(), description, actionTaken: actionTaken || undefined });
      toast('Reported. A senior will review it.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  const ready = (resident?.careHomeId || careHomeId) && description.trim();
  return (
    <SideSlider title="Report a medicine error" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !ready}>{busy ? 'Saving…' : 'Report'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>Say what happened. Reporting is for learning and keeping people safe. If a resident is unwell, get medical help first.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="Resident" value={residentId} onChange={setResidentId} options={residents.map((row) => ({ value: row.id, label: `${row.name} (${row.careHomeName})` }))} placeholder="Choose a resident" hint={careHomeId ? undefined : 'Leave empty only for a problem that is not about one resident, and choose a care home at the top first.'} />
        <SelectField label="What went wrong" value={kind} onChange={setKind} options={MEDICATION_ERROR_KIND_OPTIONS} />
        <SelectField label="How much harm" value={severity} onChange={setSeverity} options={MEDICATION_ERROR_SEVERITY_OPTIONS} />
        <TextField label="When it happened" type="datetime-local" value={occurredAt} onChange={setOccurredAt} />
        <TextAreaField label="What happened" value={description} onChange={setDescription} rows={4} required />
        <TextAreaField label="What was done about it" value={actionTaken} onChange={setActionTaken} rows={3} />
      </div>
    </SideSlider>
  );
}
