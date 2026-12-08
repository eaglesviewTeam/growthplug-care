'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, ComplianceAssignmentDetail, ComplianceReviewView, EvidenceView } from '@growthplug-care/shared-types';
import {
  COMPLIANCE_STATUS_TONES,
  PageHeader,
  RISK_LEVEL_TONES,
  StatusBadge,
  StatusFrom,
  TextAreaField,
  describeDue,
  formatDate,
  formatDateTime,
  humanise,
  toast,
} from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { CqcDomainBadges } from '../../../../components/compliance/CqcDomainBadges';
import { DecisionDialog } from '../../../../components/compliance/DecisionDialog';
import { EvidenceList } from '../../../../components/compliance/EvidenceList';
import { RequirementPositionCard } from '../../../../components/compliance/RequirementPositionCard';
import { ReviewHistory } from '../../../../components/compliance/ReviewHistory';
import { ReviewPanel } from '../../../../components/compliance/ReviewPanel';
import { UploadEvidencePanel } from '../../../../components/compliance/UploadEvidencePanel';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useAuthStore } from '../../../../store/auth.store';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const profile = useAuthStore((state) => state.profile);
  const [detail, setDetail] = useState<ComplianceAssignmentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [waiting, setWaiting] = useState<EvidenceView[]>([]);
  const [uploadKey, setUploadKey] = useState(0);
  const [panel, setPanel] = useState<'review' | 'upload' | null>(null);
  const [decision, setDecision] = useState<'approve' | 'return' | null>(null);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [raiseFor, setRaiseFor] = useState<ComplianceReviewView | null>(null);
  const homeId = detail?.row.careHomeId;
  const canSubmit = usePermission('compliance:submit', homeId);
  const canEdit = usePermission('compliance:edit', homeId);
  const canApprove = usePermission('compliance:approve', homeId);
  const canUpload = usePermission('evidence:create', homeId);
  const canVerify = usePermission('evidence:verify', homeId);
  const canRaiseAction = usePermission('correctiveAction:create', homeId);

  const load = useCallback(() => {
    if (!id) return;
    services.compliance.assignment(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.compliance.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/register/">Back to the register</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 200 }} /></div>;

  const { row, requirement, reviews } = detail;
  const evidenceTotal = reviews.reduce((total, review) => total + (review.evidenceCount ?? 0), 0);
  const pending = reviews.find((review) => review.approvalStatus === 'PENDING');
  const isOwner = detail.ownerId === profile?.id;
  const canStartReview = !pending && canSubmit && (isOwner || canEdit) && row.status !== 'NOT_APPLICABLE';
  const canDecide = !!pending && canApprove && pending.reviewerId !== profile?.id;

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.compliance.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title={requirement.title}
        subtitle={`${requirement.reference} · ${row.careHomeName} · ${requirement.categoryName}`}
        actions={
          <>
            <Link href="/compliance/register/" className="btn">Back</Link>
            {canEdit ? <Link href={`/compliance/edit/?id=${requirement.id}`} className="btn">Edit</Link> : null}
            {canStartReview ? <button type="button" className="btn primary" onClick={() => setPanel('review')}>Review now</button> : null}
            {canDecide ? <><button type="button" className="btn primary" onClick={() => setDecision('approve')}>Approve</button><button type="button" className="btn danger" onClick={() => setDecision('return')}>Send back</button></> : null}
          </>
        }
      />
      {pending ? (
        <div className="alert b" role="status">
          <span>A review submitted by <strong>{pending.reviewerName}</strong> on {formatDate(pending.reviewDate)} is waiting for approval. The status changes once someone else approves it.</span>
        </div>
      ) : null}
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <h3>Where this stands</h3>
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={COMPLIANCE_STATUS_TONES} value={row.status} /></div>
              <div><div className="muted small-text">Risk</div><StatusFrom map={RISK_LEVEL_TONES} value={row.riskLevel} /></div>
              <div><div className="muted small-text">Responsible</div><strong>{row.ownerName ?? 'Not assigned'}</strong></div>
              <div><div className="muted small-text">Last reviewed</div><strong>{formatDate(row.lastReviewedAt)}</strong></div>
              <div>
                <div className="muted small-text">Next review</div>
                {row.pendingApproval ? <StatusBadge tone="b">Waiting for approval</StatusBadge> : <strong className={row.isOverdue ? 'tone-r' : undefined}>{formatDate(row.nextReviewDate)} · {describeDue(row.nextReviewDate)}</strong>}
              </div>
              <div><div className="muted small-text">Checked</div><strong>{humanise(requirement.frequency)}</strong></div>
            </div>
          </div>
          <RequirementPositionCard detail={detail} />
          <div className="card"><h3>Review history</h3><ReviewHistory reviews={reviews} onRaiseAction={canRaiseAction ? setRaiseFor : undefined} /></div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>What must be met</h3>
            <p style={{ marginTop: 0 }}>{requirement.description || <span className="muted">No description added.</span>}</p>
            <div className="muted small-text">Source: {humanise(requirement.source)}{requirement.sourceReference ? ` — ${requirement.sourceReference}` : ''}</div>
            {requirement.evidenceRequired ? <div className="alert b" style={{ marginTop: '.8rem', marginBottom: 0 }}><span>Evidence expected: {requirement.evidenceRequired}</span></div> : null}
          </div>
          <div className="card">
            <h3>CQC and regulatory mapping</h3>
            <dl className="mapping-list">
              <div><dt>Related CQC domain</dt><dd><CqcDomainBadges domains={requirement.cqcDomains} /></dd></div>
              <div><dt>Quality statements</dt><dd>{requirement.qualityStatements.length ? requirement.qualityStatements.map((item) => <div key={item.id}>{item.reference} · {item.label}</div>) : <span className="muted">None linked</span>}</dd></div>
              <div><dt>KLOEs</dt><dd>{requirement.kloes.length ? requirement.kloes.map((item) => <div key={item.id}>{item.reference} · {item.label}</div>) : <span className="muted">None linked</span>}</dd></div>
              <div><dt>Regulations</dt><dd>{requirement.regulations.length ? requirement.regulations.map((item) => <div key={item.id}>{item.reference} · {item.label}</div>) : requirement.sourceReference ? <div>{requirement.sourceReference}</div> : <span className="muted">None linked</span>}</dd></div>
              <div><dt>Supporting evidence</dt><dd>{evidenceTotal ? `${evidenceTotal} file${evidenceTotal === 1 ? '' : 's'} across ${reviews.length} review${reviews.length === 1 ? '' : 's'}` : <span className="muted">No evidence attached to reviews yet</span>}</dd></div>
            </dl>
          </div>
          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Files ready to attach</h3>{canUpload ? <button type="button" className="btn small" onClick={() => setPanel('upload')}>＋ Add a file</button> : null}</div>
            <p className="muted small-text">Files you add here are attached to your next review. A file alone never makes a requirement compliant.</p>
            <EvidenceList entityType="ComplianceAssignment" entityId={id} canVerify={canVerify} refreshKey={uploadKey} onLoaded={setWaiting} />
          </div>
          <div className="card">
            <h3>Conversation</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => (
                <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {panel === 'review' ? <ReviewPanel detail={detail} evidence={waiting} onClose={() => setPanel(null)} onSubmitted={load} /> : null}
      {panel === 'upload' ? <UploadEvidencePanel assignmentId={id} onClose={() => setPanel(null)} onUploaded={() => setUploadKey((value) => value + 1)} /> : null}
      {decision && pending ? <DecisionDialog reviewId={pending.id} mode={decision} title={decision === 'approve' ? 'Approve this review' : 'Send this review back'} onClose={() => setDecision(null)} onDecided={load} /> : null}
      {raiseFor ? (
        <RaiseActionPanel
          seed={{ sourceType: 'COMPLIANCE_REVIEW', sourceId: raiseFor.id, title: `${raiseFor.newStatus === 'NON_COMPLIANT' ? 'Resolve non-compliance' : 'Close the gap'}: ${requirement.title}`, priority: raiseFor.riskAssessment ?? (raiseFor.newStatus === 'NON_COMPLIANT' ? 'HIGH' : 'MEDIUM'), sourceLabel: `the ${formatDate(raiseFor.reviewDate)} review of ${requirement.title}` }}
          onClose={() => setRaiseFor(null)}
          onRaised={load}
        />
      ) : null}
    </>
  );
}

export default function ComplianceDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
