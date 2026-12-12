'use client';

import { useState } from 'react';
import { STAFF_CHECK_LABELS } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { STAFF_CHECK_STATUS_OPTIONS } from '../../constants/staff-checks';
import type { SaveCheckPanelProps } from '../../interfaces/staff-checks.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Record the state of one check for one person. */
export function SaveCheckPanel({ userId, personName, checkType, current, onClose, onSaved }: SaveCheckPanelProps) {
  const [status, setStatus] = useState<string>(current.status === 'NOT_STARTED' || current.status === 'EXPIRED' ? 'REQUESTED' : current.status);
  const [completedOn, setCompletedOn] = useState(current.completedOn ?? '');
  const [expiresOn, setExpiresOn] = useState(current.expiresOn ?? '');
  const [reference, setReference] = useState(current.reference ?? '');
  const [note, setNote] = useState(current.note ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.workforce.saveCheck(userId, checkType, { status, completedOn: completedOn || undefined, expiresOn: expiresOn || undefined, reference: reference || undefined, note: note || undefined });
      toast('Saved.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={STAFF_CHECK_LABELS[checkType]} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{personName}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="Where it stands" value={status} onChange={setStatus} options={STAFF_CHECK_STATUS_OPTIONS} />
        <TextField label="Done on" type="date" value={completedOn} onChange={setCompletedOn} />
        <TextField label="Runs out on" type="date" value={expiresOn} onChange={setExpiresOn} hint="Leave empty if it does not run out." />
        <TextField label="Reference or certificate number" value={reference} onChange={setReference} />
        <TextAreaField label="Notes" value={note} onChange={setNote} rows={3} />
      </div>
    </SideSlider>
  );
}
