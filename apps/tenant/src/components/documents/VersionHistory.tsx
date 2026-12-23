'use client';

import { useState } from 'react';
import type { DocumentDetail, DocumentVersionView } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { DOCUMENT_STATUS_TONES } from '../../constants/documents';
import type { DocumentDecisionMode } from '../../interfaces/document.interface';
import { Paged } from '../Paged';
import { services } from '../../lib/api';
import { saveDocumentFile } from '../../lib/document-download';
import { messageOf } from '../../lib/validation';

interface VersionHistoryProps {
  detail: DocumentDetail;
  onChanged: (document: DocumentDetail) => void;
  onDecide: (versionId: string, mode: DocumentDecisionMode) => void;
}

/** Every version, newest first. Older ones stay readable and are marked as replaced. */
export function VersionHistory({ detail, onChanged, onDecide }: VersionHistoryProps) {
  const [busy, setBusy] = useState('');
  const [reading, setReading] = useState<{ version: DocumentVersionView; text: string | null; hasFile: boolean } | null>(null);
  const { permissions } = detail;

  async function run(key: string, action: () => Promise<DocumentDetail>, done: string) {
    setBusy(key);
    try {
      onChanged(await action());
      toast(done);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  async function read(version: DocumentVersionView) {
    setBusy(`read-${version.id}`);
    try {
      setReading({ version, ...(await services.documents.readText(detail.id, version.id)) });
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  async function download(version: DocumentVersionView) {
    setBusy(`download-${version.id}`);
    try {
      saveDocumentFile(await services.documents.download(detail.id, version.id), version.fileName ?? `${detail.reference}-${version.versionLabel}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="card">
      <h3>Versions</h3>
      <Paged items={detail.versions}>{(page) => (
      <ul className="timeline">
        {page.map((version) => (
          <li key={version.id}>
            <time>{formatDate(version.createdAt)}</time>
            <div>
              <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
                <strong>Version {version.versionLabel}</strong>
                <StatusFrom map={DOCUMENT_STATUS_TONES} value={version.status} />
                {version.id === detail.currentVersionId ? <span className="badge g">Read this one</span> : null}
              </div>
              {version.changeSummary ? <div>{version.changeSummary}</div> : null}
              <div className="cell-sub">
                {version.createdByName ? `Added by ${version.createdByName}` : 'Added'}
                {version.submittedByName ? ` · submitted by ${version.submittedByName}` : ''}
                {version.approvedByName ? ` · approved by ${version.approvedByName} on ${formatDate(version.approvedAt as string)}` : ''}
                {version.publishedAt ? ` · published ${formatDate(version.publishedAt)}` : ''}
                {version.supersededAt ? ` · replaced ${formatDate(version.supersededAt)}` : ''}
              </div>
              {version.decisionComments ? <div className="cell-sub">Note: {version.decisionComments}</div> : null}
              <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', marginTop: '.5rem' }}>
                <button type="button" className="btn small" disabled={busy === `read-${version.id}`} onClick={() => read(version)}>{busy === `read-${version.id}` ? 'Opening…' : 'Read'}</button>
                {version.hasFile ? <button type="button" className="btn small" disabled={busy === `download-${version.id}`} onClick={() => download(version)}>{busy === `download-${version.id}` ? 'Preparing…' : 'Download'}</button> : null}
                {version.status === 'DRAFT' && permissions.canSubmit ? <button type="button" className="btn small primary" disabled={!!busy} onClick={() => run(`submit-${version.id}`, () => services.documents.submit(detail.id, version.id), 'Submitted for approval.')}>Submit for approval</button> : null}
                {version.status === 'SUBMITTED' && permissions.canApprove ? <button type="button" className="btn small primary" onClick={() => onDecide(version.id, 'approve')}>Approve</button> : null}
                {version.status === 'SUBMITTED' && permissions.canReject ? <button type="button" className="btn small danger" onClick={() => onDecide(version.id, 'reject')}>Send back</button> : null}
                {version.status === 'APPROVED' && permissions.canPublish ? <button type="button" className="btn small primary" disabled={!!busy} onClick={() => run(`publish-${version.id}`, () => services.documents.publish(detail.id, version.id), 'Published.')}>Publish</button> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
      )}</Paged>
      {reading ? (
        <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setReading(null)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label={`${detail.title} version ${reading.version.versionLabel}`} style={{ width: 'min(720px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2>{detail.title} · version {reading.version.versionLabel}</h2>
            {reading.text ? <div style={{ whiteSpace: 'pre-wrap', maxHeight: '60vh', overflowY: 'auto' }} tabIndex={0}>{reading.text}</div>
              : <p className="muted">{reading.hasFile ? 'This version is a file with no text to show here. Use Download to open it.' : 'There is nothing to show for this version.'}</p>}
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}><button type="button" className="btn" onClick={() => setReading(null)}>Close</button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
