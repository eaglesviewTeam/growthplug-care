'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PREVIEWABLE_MIME_TYPES } from '@growthplug-care/shared-types';
import { ModalDialog } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { downloadEvidence } from '../../lib/download';
import { messageOf } from '../../lib/validation';

interface EvidencePreviewDialogProps {
  evidence: { id: string; title: string; fileName: string; mimeType: string } | null;
  onClose: () => void;
}

/** Shows a PDF, picture or text file inside the page, so it can be checked without downloading it. */
export function EvidencePreviewDialog({ evidence, onClose }: EvidencePreviewDialogProps) {
  const [url, setUrl] = useState('');
  const [problem, setProblem] = useState('');
  const previewable = !!evidence && (PREVIEWABLE_MIME_TYPES as readonly string[]).includes(evidence.mimeType);

  useEffect(() => {
    setUrl('');
    setProblem('');
    if (!evidence || !previewable) return;
    let objectUrl = '';
    services.cqc.evidencePreview(evidence.id)
      .then((blob) => { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); })
      .catch((error) => setProblem(messageOf(error)));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [evidence, previewable]);

  if (!evidence) return null;
  const isImage = evidence.mimeType.startsWith('image/');
  return (
    <ModalDialog
      open
      wide
      title={evidence.title}
      onClose={onClose}
      footer={<>
        <Link href={`/compliance/cqc/evidence/?evidenceId=${evidence.id}`} className="btn">Open in Evidence management</Link>
        <button type="button" className="btn" onClick={() => void downloadEvidence(evidence.id, evidence.fileName)}>Download</button>
        <button type="button" className="btn primary" onClick={onClose}>Close</button>
      </>}
    >
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}
      {!previewable ? <p className="muted">This type of file cannot be shown here. Download it to open it.</p> : null}
      {previewable && !url && !problem ? <div className="skeleton" style={{ height: 320 }} /> : null}
      {url && isImage ? <img src={url} alt={evidence.title} style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} /> : null}
      {/* The browser's PDF viewer does not run in a sandboxed frame, so only text is sandboxed. */}
      {url && !isImage ? <iframe src={url} title={evidence.title} sandbox={evidence.mimeType === 'text/plain' ? '' : undefined} style={{ width: '100%', height: 'min(70vh, 36rem)', border: 0 }} /> : null}
    </ModalDialog>
  );
}
