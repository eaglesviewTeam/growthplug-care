'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, DocumentDetail } from '@growthplug-care/shared-types';
import { DOCUMENT_CONFIDENTIALITY_LABELS } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { AcknowledgementReportPanel } from '../../../../components/documents/AcknowledgementReportPanel';
import { usePermission } from '../../../../lib/usePermission';
import { PolicyQuizReviewPanel } from '../../../../components/documents/PolicyQuizReviewPanel';
import { EditDocumentPanel } from '../../../../components/documents/EditDocumentPanel';
import { DocumentDecisionDialog } from '../../../../components/documents/DocumentDecisionDialog';
import { DownloadHistoryPanel } from '../../../../components/documents/DownloadHistoryPanel';
import { NewVersionPanel } from '../../../../components/documents/NewVersionPanel';
import { VersionHistory } from '../../../../components/documents/VersionHistory';
import { DATE_STATE_TONES, DOCUMENT_STATUS_TONES } from '../../../../constants/documents';
import type { DocumentDecisionMode } from '../../../../interfaces/document.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const canReviewQuiz = usePermission('document:approve');
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [decision, setDecision] = useState<{ versionId: string; mode: DocumentDecisionMode } | null>(null);
  const [addingVersion, setAddingVersion] = useState(false);
  const [editing, setEditing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(() => {
    if (!id) return;
    services.documents.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.documents.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  const changed = (updated: DocumentDetail) => {
    setDetail(updated);
    setRefreshKey((value) => value + 1);
    services.documents.activity(id).then(setComments).catch(() => undefined);
  };

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.documents.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/documents/">Back to documents</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const inPipeline = detail.versions.some((version) => version.status === 'DRAFT' || version.status === 'SUBMITTED' || version.status === 'APPROVED');
  const live = detail.versions.find((version) => version.id === detail.currentVersionId);
  const archived = detail.status === 'ARCHIVED';

  return (
    <>
      <PageHeader
        title={`${detail.reference} · ${detail.title}`}
        subtitle={`${detail.categoryName} · ${detail.careHomeName ?? 'Whole organisation'} · owned by ${detail.ownerName}`}
        actions={
          <>
            <Link href="/documents/" className="btn">Back</Link>
            {permissions.canEdit && !archived ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit details</button> : null}
            {permissions.canEdit && !archived && !inPipeline ? <button type="button" className="btn" onClick={() => setAddingVersion(true)}>Add a new version</button> : null}
            {permissions.canArchive && !archived ? <button type="button" className="btn danger" onClick={() => setDecision({ versionId: detail.currentVersionId ?? detail.versions[0]?.id ?? '', mode: 'archive' })}>Archive</button> : null}
          </>
        }
      />
      {detail.status === 'REVIEW_DUE' ? <div className="alert a" role="status"><span><strong>Review due:</strong> the review date has passed. Add a new version, or ask for the review date to be moved.</span></div> : null}
      {detail.expiryState === 'PAST' ? <div className="alert r" role="status"><span><strong>Expired:</strong> this document passed its expiry date on {formatDate(detail.expiryDate as string)}.</span></div> : null}

      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Stage</div><StatusFrom map={DOCUMENT_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">People read</div><strong>{live ? `Version ${live.versionLabel}` : 'Nothing published yet'}</strong></div>
              <div><div className="muted small-text">Comes into effect</div><strong>{detail.effectiveDate ? formatDate(detail.effectiveDate) : '—'}</strong></div>
              <div><div className="muted small-text">Next review</div><strong>{detail.reviewDate ? formatDate(detail.reviewDate) : '—'}</strong>{detail.reviewState !== 'NONE' ? <div><StatusFrom map={DATE_STATE_TONES} value={detail.reviewState} /></div> : null}</div>
              <div><div className="muted small-text">Expires</div><strong>{detail.expiryDate ? formatDate(detail.expiryDate) : '—'}</strong>{detail.expiryState === 'SOON' || detail.expiryState === 'PAST' ? <div><StatusFrom map={DATE_STATE_TONES} value={detail.expiryState} /></div> : null}</div>
              <div><div className="muted small-text">Review rhythm</div><strong>{detail.reviewFrequencyMonths ? `Every ${detail.reviewFrequencyMonths} month${detail.reviewFrequencyMonths === 1 ? '' : 's'}` : 'Not set'}</strong></div>
              <div><div className="muted small-text">Who can open it</div><strong>{DOCUMENT_CONFIDENTIALITY_LABELS[detail.confidentiality].split(':')[0]}</strong></div>
            </div>
            {detail.description ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{detail.description}</p> : null}
            {detail.requiresAcknowledgement ? <p className="muted small-text" style={{ marginBottom: 0 }}>Staff must acknowledge this within {detail.acknowledgementDueDays} days of it being published.</p> : null}
          </div>
          <VersionHistory detail={detail} onChanged={changed} onDecide={(versionId, mode) => setDecision({ versionId, mode })} />
        </div>
        <div className="stack">
          {detail.requiresAcknowledgement ? <AcknowledgementReportPanel documentId={detail.id} refreshKey={refreshKey} /> : null}
          {detail.requiresAcknowledgement && canReviewQuiz ? <PolicyQuizReviewPanel documentId={detail.id} refreshKey={refreshKey} /> : null}
          {permissions.canSeeDownloads ? <DownloadHistoryPanel documentId={detail.id} /> : null}
          <div className="card">
            <h3>Conversation</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {decision ? <DocumentDecisionDialog documentId={detail.id} versionId={decision.versionId} mode={decision.mode} onClose={() => setDecision(null)} onDone={changed} /> : null}
      {editing ? <EditDocumentPanel document={detail} onClose={() => setEditing(false)} onSaved={changed} /> : null}
      {addingVersion ? <NewVersionPanel documentId={detail.id} currentLabel={live?.versionLabel ?? null} onClose={() => setAddingVersion(false)} onAdded={changed} /> : null}
    </>
  );
}

export default function DocumentDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
