'use client';

import { useState } from 'react';
import type { IpcOutbreakDetail } from '@growthplug-care/shared-types';
import { TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { OUTBREAK_DIALOG_COPY } from '../../constants/housekeeping';
import type { OutbreakDialogMode } from '../../interfaces/housekeeping.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface OutbreakDialogProps {
  outbreak: IpcOutbreakDetail;
  mode: OutbreakDialogMode;
  onClose: () => void;
  onDone: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** One dialog for each step of an outbreak, asking only for what the server needs at that step. */
export function OutbreakDialog({ outbreak, mode, onClose, onDone }: OutbreakDialogProps) {
  const copy = OUTBREAK_DIALOG_COPY[mode];
  const [controlMeasures, setControlMeasures] = useState(outbreak.controlMeasures ?? '');
  const [closureNotes, setClosureNotes] = useState(outbreak.closureNotes ?? '');
  const [lessonsLearned, setLessonsLearned] = useState(outbreak.lessonsLearned ?? '');
  const [reportedAt, setReportedAt] = useState(today());
  const [reference, setReference] = useState(outbreak.authorityReference ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (mode === 'CONTAINED' && !controlMeasures.trim()) return setError('Write down the control measures first.');
    if (mode === 'CLOSED' && !closureNotes.trim()) return setError('Write the closure notes first.');
    if (mode === 'CLOSED' && outbreak.status !== 'SUSPECTED' && !lessonsLearned.trim()) return setError('Write the lessons learned first.');
    setBusy(true);
    try {
      if (mode === 'AUTHORITY') await services.housekeeping.recordAuthorityReport(outbreak.id, { reportedAt: new Date(`${reportedAt}T12:00:00Z`).toISOString(), reference: reference.trim() || undefined });
      else await services.housekeeping.transitionOutbreak(outbreak.id, { status: mode, controlMeasures: controlMeasures.trim() || undefined, closureNotes: closureNotes.trim() || undefined, lessonsLearned: lessonsLearned.trim() || undefined });
      toast(copy.done);
      onDone();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2>{copy.title}</h2>
        <p className="muted">{copy.hint}</p>
        {error ? <div className="alert r" role="alert" style={{ marginBottom: '1rem' }}>{error}</div> : null}
        {mode === 'AUTHORITY' ? (
          <>
            <TextField label="Date reported" type="date" value={reportedAt} onChange={setReportedAt} />
            <TextField label="Their reference (if they gave one)" value={reference} onChange={setReference} />
          </>
        ) : null}
        {mode === 'CONTAINED' ? <TextAreaField label="Control measures in place" value={controlMeasures} onChange={setControlMeasures} rows={4} required /> : null}
        {mode === 'CLOSED' ? (
          <>
            <TextAreaField label="Closure notes" value={closureNotes} onChange={setClosureNotes} rows={3} required />
            <TextAreaField label={outbreak.status === 'SUSPECTED' ? 'Lessons learned (optional)' : 'Lessons learned'} value={lessonsLearned} onChange={setLessonsLearned} rows={3} required={outbreak.status !== 'SUSPECTED'} />
          </>
        ) : null}
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${mode === 'CLOSED' ? 'danger' : 'primary'}`} onClick={confirm} disabled={busy}>{busy ? 'Saving…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
