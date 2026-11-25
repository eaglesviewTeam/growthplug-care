'use client';

import { useState } from 'react';
import type { SafeguardingDetail, SafeguardingStatus } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { SAFEGUARDING_TRANSITION_COPY } from '../../constants/safeguarding';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface TransitionDialogProps {
  detail: SafeguardingDetail;
  target: SafeguardingStatus;
  onClose: () => void;
  onDone: (detail: SafeguardingDetail) => void;
}

/** Moves the case on. Closing asks for the outcome and closing comments; reopening asks why. */
export function TransitionDialog({ detail, target, onClose, onDone }: TransitionDialogProps) {
  const reopening = detail.status === 'CLOSED';
  const copy = reopening ? { button: 'Reopen the case', label: 'Why is it being reopened?', required: true } : SAFEGUARDING_TRANSITION_COPY[target];
  const [comments, setComments] = useState('');
  const [outcome, setOutcome] = useState(detail.outcome ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const closing = target === 'CLOSED';

  async function confirm() {
    if (copy.required && comments.trim().length < 3) return setError('Please add a few words.');
    if (closing && outcome.trim().length < 3) return setError('Record the outcome of the case.');
    setBusy(true);
    try {
      onDone(await services.safeguarding.transition(detail.id, { status: target, comments: comments || undefined, outcome: closing ? outcome : undefined }));
      toast(closing ? 'Case closed.' : reopening ? 'Case reopened.' : 'Case moved on.');
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.button} style={{ width: 'min(560px, 100%)' }}>
        <h2>{copy.button}</h2>
        {closing ? <TextAreaField label="Outcome" value={outcome} onChange={setOutcome} rows={3} required hint="What was decided, and how the person is now safe." /> : null}
        <TextAreaField label={copy.label} value={comments} onChange={setComments} rows={3} required={copy.required} />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary" onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
