'use client';

import { useState } from 'react';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface AuditDecisionDialogProps {
  auditId: string;
  mode: 'approve' | 'return' | 'cancel';
  onClose: () => void;
  onDone: () => void;
}

const COPY = {
  approve: { title: 'Approve this audit', label: 'Comment (optional)', button: 'Approve', tone: 'primary' },
  return: { title: 'Send this audit back', label: 'What needs to change?', button: 'Send back', tone: 'danger' },
  cancel: { title: 'Cancel this audit', label: 'Why is it being cancelled?', button: 'Cancel the audit', tone: 'danger' },
} as const;

export function AuditDecisionDialog({ auditId, mode, onClose, onDone }: AuditDecisionDialogProps) {
  const copy = COPY[mode];
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (mode !== 'approve' && text.trim().length < 3) return setError('Please add a few words.');
    setBusy(true);
    try {
      if (mode === 'approve') await services.audits.approve(auditId, text || undefined);
      else if (mode === 'return') await services.audits.returnAudit(auditId, text);
      else await services.audits.cancel(auditId, text);
      toast(mode === 'approve' ? 'Audit approved.' : mode === 'return' ? 'Sent back to the auditor.' : 'Audit cancelled.');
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
        <TextAreaField label={copy.label} value={text} onChange={setText} error={error} required={mode !== 'approve'} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${copy.tone}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
