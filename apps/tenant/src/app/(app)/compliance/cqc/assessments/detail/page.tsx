'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CQC_DOMAINS, type AttachedEvidence, type CqcAssessmentDetail, type CqcAssessmentItemView } from '@growthplug-care/shared-types';
import { ModalDialog, PageHeader, StatusFrom, TextAreaField, formatDate, toast } from '@growthplug-care/shared-ui';
import { EvidencePreviewDialog } from '../../../../../../components/compliance/EvidencePreviewDialog';
import { InspectionItemCard, type ItemHandlers } from '../../../../../../components/inspections/InspectionItemCard';
import { InspectionResultCard } from '../../../../../../components/inspections/InspectionResultCard';
import { InspectionTeamCard } from '../../../../../../components/inspections/InspectionTeamCard';
import { CQC_DOMAIN_LABELS } from '../../../../../../constants/cqc';
import { ASSESSMENT_STATUS_TONES } from '../../../../../../constants/cqc-ui';
import { services } from '../../../../../../lib/api';
import { messageOf } from '../../../../../../lib/validation';

type Decision = 'review' | 'approve' | 'return';
const DECISION_COPY: Record<Decision, { title: string; button: string; done: string }> = {
  review: { title: 'Mark as reviewed', button: 'Reviewed, send for approval', done: 'Reviewed and sent for approval.' },
  approve: { title: 'Approve this inspection', button: 'Approve', done: 'Inspection approved.' },
  return: { title: 'Send this inspection back', button: 'Send back', done: 'Inspection sent back.' },
};

function Workspace() {
  const id = useSearchParams().get('id') ?? '';
  const router = useRouter();
  const [detail, setDetail] = useState<CqcAssessmentDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [comments, setComments] = useState('');
  const [preview, setPreview] = useState<AttachedEvidence | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(() => services.cqc.assessment(id).then(setDetail).catch((error) => setProblem(messageOf(error))), [id]);
  useEffect(() => { if (id) void load(); else setProblem('No inspection was chosen.'); }, [id, load]);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);

  const byDomain = useMemo(() => CQC_DOMAINS.map((domain) => ({ domain, items: (detail?.items ?? []).filter((item) => item.domain === domain) })).filter((group) => group.items.length), [detail]);

  // A saved answer shows at once; the overall result is refreshed quietly a moment later.
  const replaceItem = useCallback((updated: CqcAssessmentItemView) => {
    setDetail((current) => (current ? { ...current, items: current.items.map((item) => (item.id === updated.id ? updated : item)) } : current));
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => { void services.cqc.assessment(id).then(setDetail).catch(() => undefined); }, 900);
  }, [id]);

  const itemCall = useCallback(async (call: () => Promise<CqcAssessmentItemView>, success?: string) => {
    try { replaceItem(await call()); if (success) toast(success); } catch (error) { toast(messageOf(error), 'error'); }
  }, [replaceItem]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/cqc/assessments/">Back to inspections</Link></p></div>;
  if (!detail) return <div className="skeleton" style={{ height: 240 }} />;
  const assessmentId = detail.id;

  const run = async (action: () => Promise<CqcAssessmentDetail>, success?: string) => {
    setBusy(true);
    try { setDetail(await action()); if (success) toast(success); return true; } catch (error) { toast(messageOf(error), 'error'); return false; } finally { setBusy(false); }
  };
  const handlers: ItemHandlers = {
    answer: (item, questionIndex, answer, comment) => void itemCall(() => services.cqc.respond(detail.id, item.id, { question: { questionIndex, answer, ...(comment !== undefined ? { comment } : {}) } })),
    upload: (item, index, file) => {
      const form = new FormData();
      form.append('file', file);
      form.append('title', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Evidence');
      void itemCall(() => services.cqc.uploadQuestionEvidence(detail.id, item.id, index, form), 'Evidence attached. It is also in Evidence management.');
    },
    linkEvidence: (item, index, evidenceIds) => void (async () => { for (const evidenceId of evidenceIds) await itemCall(() => services.cqc.linkQuestionEvidence(detail.id, item.id, index, evidenceId)); })(),
    addLink: (item, index, title, url) => void itemCall(() => services.cqc.addQuestionLink(detail.id, item.id, index, title, url)),
    removeLink: (item, index, linkIndex) => void itemCall(() => services.cqc.removeQuestionLink(detail.id, item.id, index, linkIndex)),
    removeEvidence: (item, index, evidenceId) => void itemCall(() => services.cqc.removeQuestionEvidence(detail.id, item.id, index, evidenceId)),
    override: (item, rating, reason) => void itemCall(() => services.cqc.respond(detail.id, item.id, { overrideRating: rating, overrideReason: reason }), 'Rating saved.'),
    clearOverride: (item) => void itemCall(() => services.cqc.respond(detail.id, item.id, { clearOverride: true })),
    comments: (item, text) => void itemCall(() => services.cqc.respond(detail.id, item.id, { comments: text }), 'Notes saved.'),
    raiseAction: (item, title) => void run(() => services.cqc.raiseItemAction(detail.id, item.id, title.trim() ? { title: title.trim() } : {}), 'Improvement action raised.'),
    openEvidence: setPreview,
  };

  async function duplicate() {
    setBusy(true);
    try {
      const copy = await services.cqc.duplicateAssessment(assessmentId);
      toast('Inspection duplicated with its answers and evidence.');
      router.push(`/compliance/cqc/assessments/detail/?id=${copy.id}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function decide() {
    if (!decision) return;
    if (decision === 'return' && !comments.trim()) return toast('Explain what needs to change.', 'error');
    const call = decision === 'review' ? () => services.cqc.reviewAssessment(assessmentId, comments || undefined)
      : decision === 'approve' ? () => services.cqc.approveAssessment(assessmentId, comments || undefined)
      : () => services.cqc.returnAssessment(assessmentId, comments);
    if (await run(call, DECISION_COPY[decision].done)) { setDecision(null); setComments(''); }
  }

  const answered = detail.items.filter((item) => item.rating).length;
  const editable = detail.can.respond && !busy;
  const result = detail.status === 'APPROVED' ? detail.approvedResult ?? detail.result : detail.result;
  const waiting = detail.status === 'PENDING_REVIEW' || detail.status === 'PENDING_APPROVAL';

  return (
    <>
      <PageHeader
        title={detail.name}
        subtitle={`${detail.reference} · ${detail.careHomeName} · ${detail.frameworkNames.join(', ')} · ${formatDate(detail.periodStart)} – ${formatDate(detail.periodEnd)}`}
        actions={
          <>
            <Link href="/compliance/cqc/assessments/" className="btn">Back</Link>
            {detail.can.duplicate ? <button type="button" className="btn" disabled={busy} onClick={duplicate}>Duplicate</button> : null}
            {detail.can.start ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.cqc.startScheduledAssessment(detail.id), 'Inspection started.')}>Start now</button> : null}
            {detail.can.submit ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.cqc.submitAssessment(detail.id), detail.type === 'ONE_OFF_TRIAL' ? 'Trial finished.' : 'Submitted for review.')}>{detail.type === 'ONE_OFF_TRIAL' ? 'Finish the trial' : 'Submit for review'}</button> : null}
            {detail.can.review ? <><button type="button" className="btn primary" onClick={() => setDecision('review')}>Mark as reviewed</button><button type="button" className="btn danger" onClick={() => setDecision('return')}>Send back</button></> : null}
            {detail.can.decide ? <><button type="button" className="btn primary" onClick={() => setDecision('approve')}>Approve</button><button type="button" className="btn danger" onClick={() => setDecision('return')}>Send back</button></> : null}
          </>
        }
      />
      <div className="stack">
        {detail.status === 'RETURNED' && detail.decisionComments ? <div className="alert a" role="status"><span><strong>Returned{detail.decidedByName ? ` by ${detail.decidedByName}` : ''}:</strong> {detail.decisionComments}</span></div> : null}
        {waiting ? (
          <Link href="/compliance/approvals/" className="alert b" role="status" style={{ textDecoration: 'none' }}>
            <span><strong>{ASSESSMENT_STATUS_TONES[detail.status].label}</strong>{detail.waitingOn ? `, waiting on ${detail.waitingOn.name}` : ''}. Submitted by {detail.submittedByName ?? 'the lead'} on {formatDate(detail.submittedAt)}. Open the approvals queue →</span>
          </Link>
        ) : null}
        {detail.type === 'ONE_OFF_TRIAL' ? <div className="alert b" role="note"><span>This is a trial. It is not reviewed and does not count towards ratings or the overview.</span></div> : null}
        <div className="card">
          <div className="row between">
            <StatusFrom map={ASSESSMENT_STATUS_TONES} value={detail.status} />
            <span className="small-text">{answered} of {detail.items.length} items rated</span>
          </div>
          <div className="bar" style={{ marginTop: '.6rem' }} aria-hidden="true"><i style={{ width: `${detail.items.length ? Math.round((answered / detail.items.length) * 100) : 0}%` }} /></div>
        </div>
        <InspectionTeamCard detail={detail} />
        {result ? <InspectionResultCard result={result} approved={detail.status === 'APPROVED'} /> : null}
        {detail.status === 'DRAFT' ? <div className="card empty"><strong>Scheduled for {formatDate(detail.periodStart)}.</strong><p>Its questions are copied in when it is started.</p></div> : null}
        {byDomain.map((group) => (
          <section key={group.domain} aria-labelledby={`domain-${group.domain}`} className="stack">
            <h2 id={`domain-${group.domain}`} style={{ margin: '.6rem 0 0', fontSize: '1.15rem' }}>{CQC_DOMAIN_LABELS[group.domain]}</h2>
            {group.items.map((item) => (
              <InspectionItemCard key={`${item.id}-${item.rating}-${item.ratingOverridden}`} item={item} scoring={detail.scoring} editable={editable} canRaiseActions={detail.can.raiseActions} approved={detail.status === 'APPROVED'} handlers={handlers} />
            ))}
          </section>
        ))}
      </div>

      <ModalDialog open={!!decision} title={decision ? DECISION_COPY[decision].title : ''} onClose={() => !busy && setDecision(null)} footer={<><button type="button" className="btn" onClick={() => setDecision(null)} disabled={busy}>Cancel</button><button type="button" className={'btn ' + (decision === 'return' ? 'danger' : 'primary')} onClick={decide} disabled={busy}>{decision ? DECISION_COPY[decision].button : ''}</button></>}>
        <TextAreaField label={decision === 'return' ? 'What needs to change? *' : result?.requiresManualReview && decision === 'approve' ? 'Your comment *' : 'Comment'} value={comments} onChange={setComments} rows={4} hint={decision === 'approve' && result?.requiresManualReview ? `A closer look is needed: ${result.reviewReasons.join(' ')}` : decision === 'approve' ? 'Items rated Requires improvement or Inadequate get an improvement action automatically.' : undefined} />
      </ModalDialog>
      <EvidencePreviewDialog evidence={preview} onClose={() => setPreview(null)} />
    </>
  );
}

export default function InspectionDetailPage() {
  return <Suspense fallback={null}><Workspace /></Suspense>;
}
