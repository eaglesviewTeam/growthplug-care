'use client';

import { useState } from 'react';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { DECISION_COPY } from '../../constants/procurement';
import type { RequestDecisionMode } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface DecisionDialogProps {
  requestId: string;
  mode: RequestDecisionMode;
  onClose: () => void;
  onDone: () => void;
}

/** Approve, decline or cancel a request, asking only for what the server needs. */
export function DecisionDialog({ requestId, mode, onClose, onDone }: DecisionDialogProps) {
  const copy = DECISION_COPY[mode];
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (copy.required && text.trim().length < 5) return setError('Please write a few words.');
    setBusy(true);
    try {
      if (mode === 'approve') await services.procurement.approveRequest(requestId, text.trim() || undefined);
      else if (mode === 'reject') await services.procurement.rejectRequest(requestId, text.trim());
      else await services.procurement.cancelRequest(requestId, text.trim());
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
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(520px, 100%)' }}>
        <h2>{copy.title}</h2>
        <TextAreaField label={copy.label} value={text} onChange={setText} required={copy.required} rows={4} />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${copy.tone}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
