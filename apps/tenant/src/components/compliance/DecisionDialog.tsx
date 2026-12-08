'use client';

import { useState } from 'react';
import type { ApprovalSource } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface DecisionDialogProps {
  /** The id of whatever is being decided: a review, assessment, evidence record or action. */
  reviewId: string;
  /** Which kind it is. Each is decided through its own service and keeps its own rules. Defaults to a compliance review. */
  source?: ApprovalSource;
  mode: 'approve' | 'return';
  title: string;
  onClose: () => void;
  onDecided: () => void;
}

/** Approve or send back a submitted review. A returned review must say what to fix. */
export function DecisionDialog({ reviewId, source = 'COMPLIANCE_REGISTER', mode, title, onClose, onDecided }: DecisionDialogProps) {
  const [comments, setComments] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (mode === 'return' && !comments.trim()) return setError('Explain what needs to change.');
    setBusy(true);
    try {
      if (source === 'CQC_ASSESSMENT') await (mode === 'approve' ? services.cqc.approveAssessment(reviewId, comments || undefined) : services.cqc.returnAssessment(reviewId, comments));
      else if (source === 'EVIDENCE_REVIEW') await services.evidence.verify(reviewId, mode === 'approve' ? 'VERIFIED' : 'REJECTED');
      else if (source === 'IMPROVEMENT_ACTION') await (mode === 'approve' ? services.actions.verify(reviewId, comments || undefined) : services.actions.reject(reviewId, comments));
      else if (mode === 'approve') await services.compliance.approve(reviewId, comments || undefined);
      else await services.compliance.returnReview(reviewId, comments);
      toast(mode === 'approve' ? (source === 'COMPLIANCE_REGISTER' ? 'Approved. The status and next review date are updated.' : 'Approved.') : 'Sent back.');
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
