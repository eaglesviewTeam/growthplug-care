'use client';

import { useState } from 'react';
import { TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { MIN_COMMENT_LENGTH, RISK_STATUS_CHANGE_COPY } from '../../constants/risks';
import type { RiskStatusChange } from '../../interfaces/risk.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface RiskStatusDialogProps {
  riskId: string;
  /** A status to move to, or "REVIEW" to record a review. */
  mode: RiskStatusChange | 'REVIEW';
  onClose: () => void;
  onDone: () => void;
}

/** One dialog for accepting, closing, reopening and reviewing a risk. */
export function RiskStatusDialog({ riskId, mode, onClose, onDone }: RiskStatusDialogProps) {
  const copy = mode === 'REVIEW' ? { title: 'Record a review', label: 'What did the review find? (optional)', button: 'Mark as reviewed', required: false, done: 'Review recorded.' } : RISK_STATUS_CHANGE_COPY[mode];
  const [text, setText] = useState('');
  const [days, setDays] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (copy.required && text.trim().length < MIN_COMMENT_LENGTH) return setError('Please add a few words.');
    setBusy(true);
    try {
      if (mode === 'REVIEW') await services.risks.markReviewed(riskId, { comment: text || undefined, nextReviewInDays: days ? Number(days) : undefined });
      else await services.risks.changeStatus(riskId, mode, text || undefined);
      toast(copy.done);
      onDone();
      onClose();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(520px, 100%)' }}>
        <h2>{copy.title}</h2>
        <TextAreaField label={copy.label} value={text} onChange={setText} error={error} required={copy.required} />
        {mode === 'REVIEW' ? <TextField label="Review again in (days)" type="number" value={days} onChange={setDays} hint="Leave empty to use the usual gap for how serious the risk is." /> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={mode === 'CLOSED' || mode === 'OPEN' ? 'btn danger' : 'btn primary'} onClick={confirm} disabled={busy}>{busy ? 'Working…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
