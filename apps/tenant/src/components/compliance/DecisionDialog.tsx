'use client';

import { useState } from 'react';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface DecisionDialogProps {
  reviewId: string;
  mode: 'approve' | 'return';
  title: string;
  onClose: () => void;
  onDecided: () => void;
}

/** Approve or send back a submitted review. A returned review must say what to fix. */
export function DecisionDialog({ reviewId, mode, title, onClose, onDecided }: DecisionDialogProps) {
  const [comments, setComments] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (mode === 'return' && !comments.trim()) return setError('Explain what needs to change.');
    setBusy(true);
    try {
      if (mode === 'approve') await services.compliance.approve(reviewId, comments || undefined);
      else await services.compliance.returnReview(reviewId, comments);
      toast(mode === 'approve' ? 'Approved. The status and next review date are updated.' : 'Sent back to the reviewer.');
      onDecided();
      onClose();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} style={{ width: 'min(520px, 100%)' }}>
        <h2>{title}</h2>
        <TextAreaField label={mode === 'approve' ? 'Comment (optional)' : 'What needs to change?'} value={comments} onChange={setComments} error={error} required={mode === 'return'} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${mode === 'approve' ? 'primary' : 'danger'}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : mode === 'approve' ? 'Approve' : 'Send back'}</button>
        </div>
      </div>
    </div>
  );
}
