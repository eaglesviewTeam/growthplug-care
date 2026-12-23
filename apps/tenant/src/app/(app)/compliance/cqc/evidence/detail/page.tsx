'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { EVIDENCE_GROUP_LABELS, PREVIEWABLE_MIME_TYPES, type EvidenceRegisterRow } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { CqcDomainBadges } from '../../../../../../components/compliance/CqcDomainBadges';
import { EditEvidencePanel } from '../../../../../../components/compliance/EditEvidencePanel';
import { EvidenceLinksDialog } from '../../../../../../components/compliance/EvidenceLinksDialog';
import { EVIDENCE_STATUS_TONES, EVIDENCE_SUPPORT_LABELS } from '../../../../../../constants/cqc-ui';
import { services } from '../../../../../../lib/api';
import { downloadEvidence } from '../../../../../../lib/download';
import { usePermission } from '../../../../../../lib/usePermission';
import { messageOf } from '../../../../../../lib/validation';

/** One piece of evidence on a page of its own: the file shown in full, with its details and links beside it. */
function EvidenceDetail() {
  const id = useSearchParams().get('id') ?? '';
  const router = useRouter();
  const canAdd = usePermission('evidence:create');
  const [evidence, setEvidence] = useState<EvidenceRegisterRow | null>(null);
  const [problem, setProblem] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileProblem, setFileProblem] = useState('');
  const [managing, setManaging] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => {
    services.cqc.evidenceRegister({ evidenceId: id, limit: 1 })
      .then((page) => (page.data[0] ? setEvidence(page.data[0]) : setProblem('That evidence was not found, or you cannot see it.')))
      .catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(() => { if (id) load(); else setProblem('No evidence was chosen.'); }, [id, load]);

  const previewable = !!evidence && !evidence.recordType && (PREVIEWABLE_MIME_TYPES as readonly string[]).includes(evidence.mimeType);
  useEffect(() => {
    setFileUrl('');
    setFileProblem('');
    if (!evidence || !previewable) return;
    let objectUrl = '';
    services.cqc.evidencePreview(evidence.id)
      .then((blob) => { objectUrl = URL.createObjectURL(blob); setFileUrl(objectUrl); })
      .catch((error) => setFileProblem(messageOf(error)));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [evidence?.id, previewable]); // eslint-disable-line react-hooks/exhaustive-deps

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/cqc/evidence/">Back to Evidence management</Link></p></div>;
  if (!evidence) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 320 }} /></div>;

  const isImage = evidence.mimeType.startsWith('image/');
  return (
    <>
      <PageHeader
        title={evidence.title}
        subtitle={`${evidence.category ?? 'Evidence'} · ${evidence.careHomeName ?? 'Organisation-wide'} · ${EVIDENCE_GROUP_LABELS[evidence.group]}`}
        actions={<>
          <button type="button" className="btn" onClick={() => router.back()}>← Back</button>
          {canAdd && !evidence.recordType ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit details</button> : null}
          {!evidence.recordType ? <button type="button" className="btn" onClick={() => downloadEvidence(evidence.id, evidence.fileName).catch((error) => toast(messageOf(error), 'error'))}>Download</button> : null}
        </>}
      />
      <div className="stack">
        <div className="card">
          {fileProblem ? <div className="alert r" role="alert">{fileProblem}</div> : null}
          {evidence.recordType ? <p className="muted">This is a record from another part of the app, not an uploaded file.</p> : null}
          {!evidence.recordType && !previewable ? <p className="muted">This type of file cannot be shown here. Download it to open it.</p> : null}
          {previewable && !fileUrl && !fileProblem ? <div className="skeleton" style={{ height: 480 }} /> : null}
          {fileUrl && isImage ? <img src={fileUrl} alt={evidence.title} style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} /> : null}
          {/* The browser's PDF viewer does not run in a sandboxed frame, so only text is sandboxed. */}
          {fileUrl && !isImage ? <iframe src={fileUrl} title={evidence.title} sandbox={evidence.mimeType === 'text/plain' ? '' : undefined} style={{ width: '100%', height: 'min(80vh, 48rem)', border: 0 }} /> : null}
        </div>

        <div className="card">
          <h3>Details</h3>
          <dl className="grid auto" style={{ gap: '.8rem', margin: 0 }}>
            <div><dt>Status</dt><dd><StatusFrom map={EVIDENCE_STATUS_TONES} value={evidence.status} /></dd></div>
            <div><dt>Source</dt><dd>{evidence.source}</dd></div>
            <div><dt>Key questions</dt><dd><CqcDomainBadges domains={evidence.domains} /></dd></div>
            <div><dt>Evidence date</dt><dd>{evidence.evidenceDate ? formatDate(evidence.evidenceDate) : 'Not set'}</dd></div>
            <div><dt>{evidence.status === 'EXPIRED' ? 'Expired' : 'Review by'}</dt><dd>{evidence.expiryDate ? formatDate(evidence.expiryDate) : 'Not set'}</dd></div>
            <div><dt>Uploaded by</dt><dd>{evidence.uploadedByName} on {formatDate(evidence.createdAt)}</dd></div>
            {evidence.verifiedByName ? <div><dt>Verified by</dt><dd>{evidence.verifiedByName}</dd></div> : null}
            <div><dt>Description</dt><dd>{evidence.description || <span className="muted">No description</span>}</dd></div>
          </dl>
        </div>

        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>Linked to</h3>
            {canAdd ? <button type="button" className="btn small" onClick={() => setManaging(true)}>Manage links</button> : null}
          </div>
          {evidence.links.length ? (
            <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
              {evidence.links.map((link) => <li key={link.id}><span className="muted">{EVIDENCE_SUPPORT_LABELS[link.entityType] ?? link.entityType}:</span> {link.label}</li>)}
            </ul>
          ) : <p className="muted">Not linked to anything yet.</p>}
        </div>
      </div>
      {editing ? <EditEvidencePanel evidence={evidence} onClose={() => setEditing(false)} onSaved={load} /> : null}
      <EvidenceLinksDialog evidence={managing ? evidence : null} onClose={() => setManaging(false)} onChanged={(row) => { setEvidence(row); load(); }} />
    </>
  );
}

export default function EvidenceDetailPage() {
  return <Suspense fallback={null}><EvidenceDetail /></Suspense>;
}
