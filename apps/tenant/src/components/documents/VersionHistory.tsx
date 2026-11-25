'use client';

import { useState } from 'react';
import type { DocumentDetail, DocumentVersionView } from '@growthplug-care/shared-types';
import { StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { DOCUMENT_STATUS_TONES } from '../../constants/documents';
import type { DocumentDecisionMode } from '../../interfaces/document.interface';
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
      <ul className="timeline">
        {detail.versions.map((version) => (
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
    </div>
  );
}
