'use client';

import { useState } from 'react';
import type { DocumentDetail } from '@growthplug-care/shared-types';
import { TextAreaField, toast } from '@growthplug-care/shared-ui';
import { DECISION_COPY } from '../../constants/documents';
import type { DocumentDecisionMode } from '../../interfaces/document.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface DocumentDecisionDialogProps {
  documentId: string;
  versionId: string;
  mode: DocumentDecisionMode;
  onClose: () => void;
  onDone: (document: DocumentDetail) => void;
}

/** Approve, send back or archive, with the words the server needs. */
export function DocumentDecisionDialog({ documentId, versionId, mode, onClose, onDone }: DocumentDecisionDialogProps) {
  const copy = DECISION_COPY[mode];
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (copy.required && text.trim().length < 3) return setError('Please write a few words.');
    setBusy(true);
    try {
      const updated = mode === 'approve'
        ? await services.documents.approve(documentId, versionId, text.trim() || undefined)
        : mode === 'reject'
          ? await services.documents.reject(documentId, versionId, text.trim())
          : await services.documents.archive(documentId, text.trim());
      toast(copy.done);
      onDone(updated);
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
        <TextAreaField label={copy.label} value={text} onChange={(value) => { setText(value); setError(''); }} rows={3} required={copy.required} />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${copy.danger ? 'danger' : 'primary'}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
