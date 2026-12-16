'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { describeAnswer, visibleQuestionIds, type ActivityView, type AuditDetail, type AuditFindingView, type EvidenceView } from '@growthplug-care/shared-types';
import {
  ACTION_STATUS_TONES,
  AUDIT_RESULT_TONES,
  AUDIT_STATUS_TONES,
  PageHeader,
  RISK_LEVEL_TONES,
  ScoreRing,
  StatusBadge,
  StatusFrom,
  TextAreaField,
  describeDue,
  formatDate,
  formatDateTime,
  toast,
} from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { AttachmentsPanel } from '../../../../components/attachments/AttachmentsPanel';
import { AuditTrail } from '../../../../components/attachments/AuditTrail';
import { AuditDecisionDialog } from '../../../../components/audits/AuditDecisionDialog';
import { FollowUpAuditDialog } from '../../../../components/audits/FollowUpAuditDialog';
import { QuestionInput } from '../../../../components/audits/QuestionInput';
import { FINDING_TONES } from '../../../../constants/audits';
import { downloadAuditReport } from '../../../../lib/download';
import { usePermission } from '../../../../lib/usePermission';
import type { AnswerDraft } from '../../../../interfaces/audit.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

const EMPTY: AnswerDraft = { value: '', comment: '', evidenceIds: [], evidenceUrls: [] };

/** Plain-words rendering of a stored answer for read-only views. */
function describeStored(detail: AuditDetail, questionId: string, value: string | null): string {
  const question = detail.sections.flatMap((section) => section.questions).find((entry) => entry.id === questionId);
  return question ? describeAnswer(question.answerType, value) : (value ?? 'No answer');
}

function DetailView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<AuditDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [files, setFiles] = useState<Map<string, EvidenceView>>(new Map());
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [dialog, setDialog] = useState<'approve' | 'return' | 'cancel' | null>(null);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [followUp, setFollowUp] = useState<'retake' | 'next' | null>(null);
  const [comment, setComment] = useState('');
  const [raiseFor, setRaiseFor] = useState<AuditFindingView | null>(null);
  const canRaiseAction = usePermission('correctiveAction:create', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.audits.get(id).then((row) => {
      setDetail(row);
      setAnswers(Object.fromEntries(row.answers.map((answer) => [answer.questionId, { value: answer.value ?? '', comment: answer.comment ?? '', evidenceIds: answer.evidenceIds, evidenceUrls: answer.evidenceUrls ?? [] }])));
    }).catch((error) => setProblem(messageOf(error)));
    services.followUp.attachments({ entityType: 'Audit', entityId: id }).then((result) => setFiles(new Map(result.files.map((file) => [file.id, file])))).catch(() => undefined);
    services.audits.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  const questions = useMemo(() => detail?.sections.flatMap((section) => section.questions) ?? [], [detail]);
  const answered = (questionId: string) => {
    const answer = answers[questionId];
    const question = questions.find((entry) => entry.id === questionId);
    return question?.answerType === 'FILE' ? !!answer?.evidenceIds.length : !!answer?.value && answer.value !== '[]';
  };
  // Questions that depend on an earlier answer appear (and count) only once that answer is given.
  const shown = useMemo(() => visibleQuestionIds(questions, (questionId) => answers[questionId]?.value), [questions, answers]);
  const unanswered = questions.filter((question) => shown.has(question.id) && question.required && !answered(question.id)).length;
  const payload = () => questions.filter((question) => shown.has(question.id) && answers[question.id]).map((question) => ({ questionId: question.id, value: answers[question.id].value, comment: answers[question.id].comment, evidenceIds: answers[question.id].evidenceIds, evidenceUrls: answers[question.id].evidenceUrls }));

  async function run(action: () => Promise<AuditDetail>, message: string) {
    setBusy(true);
    setSubmitError('');
    try {
      const result = await action();
      setDetail(result);
      toast(message);
      load();
    } catch (error) {
      setSubmitError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.audits.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/audits/">Back to audits</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const closed = detail.status === 'APPROVED' || detail.status === 'SUBMITTED' || detail.status === 'CANCELLED';
  let questionNumber = 0;

  return (
    <>
      <PageHeader
        title={detail.title}
        subtitle={`${detail.reference} · ${detail.careHomeName} · ${detail.templateName}`}
        actions={
          <>
            <Link href="/audits/" className="btn">Back</Link>
            {detail.status === 'SUBMITTED' || detail.status === 'APPROVED' ? <button type="button" className="btn" onClick={() => downloadAuditReport(detail.id, detail.reference).catch((error) => toast(messageOf(error), 'error'))}>Download report (PDF)</button> : null}
            {permissions.canDecide ? <><button type="button" className="btn primary" onClick={() => setDialog('approve')}>Approve</button><button type="button" className="btn danger" onClick={() => setDialog('return')}>Send back</button></> : null}
            {permissions.canRetake ? <button type="button" className="btn primary" onClick={() => setFollowUp('retake')}>Retake audit</button> : null}
            {permissions.canScheduleNext ? <button type="button" className="btn primary" onClick={() => setFollowUp('next')}>Schedule next audit</button> : null}
            {permissions.canManage ? <button type="button" className="btn" onClick={() => setDialog('cancel')}>Cancel audit</button> : null}
          </>
        }
      />
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem', alignItems: 'center' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={AUDIT_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">Auditor</div><strong>{detail.auditorName}</strong></div>
              <div><div className="muted small-text">Due</div><strong className={detail.isOverdue ? 'tone-r' : undefined}>{formatDate(detail.dueDate)}{detail.isOverdue ? ` · ${describeDue(detail.dueDate)}` : ''}</strong></div>
              <div><div className="muted small-text">Priority</div><StatusFrom map={RISK_LEVEL_TONES} value={detail.priority} /></div>
              {detail.score !== null ? <div className="row"><ScoreRing score={detail.score} label="Audit score" /><div>{detail.result ? <StatusFrom map={AUDIT_RESULT_TONES} value={detail.result} /> : null}<div className="cell-sub">Pass mark {detail.passMark}%</div>{detail.criticalFailures ? <div className="tone-r small-text">{detail.criticalFailures} critical question{detail.criticalFailures === 1 ? '' : 's'} failed</div> : null}</div></div> : null}
            </div>
            {detail.followsAudit ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Follows</span> <Link href={`/audits/detail/?id=${detail.followsAudit.id}`}>{detail.followsAudit.reference} · {detail.followsAudit.title}</Link></p> : null}
            {detail.followUps.length ? <p className="small-text" style={{ marginBottom: 0 }}><span className="muted">Followed by</span> {detail.followUps.map((next) => <Link key={next.id} href={`/audits/detail/?id=${next.id}`} style={{ marginRight: '.6rem' }}>{next.reference} ({formatDate(next.scheduledDate)})</Link>)}</p> : null}
            {detail.instructions ? <p style={{ marginBottom: 0 }}><strong>Instructions:</strong> {detail.instructions}</p> : null}
            {detail.status === 'RETURNED' && detail.decisionComments ? <div className="alert a" style={{ marginTop: '.8rem', marginBottom: 0 }}><span><strong>Sent back:</strong> {detail.decisionComments}</span></div> : null}
            {detail.status === 'SUBMITTED' ? <div className="alert b" style={{ marginTop: '.8rem', marginBottom: 0 }}><span>Waiting for someone other than the auditor to review it.</span></div> : null}
            {detail.approvedByName ? <p className="muted small-text" style={{ marginBottom: 0 }}>Approved by {detail.approvedByName} on {formatDate(detail.approvedAt)}{detail.decisionComments ? ` — “${detail.decisionComments}”` : ''}</p> : null}
          </div>

          {detail.sections.filter((section) => section.questions.some((question) => shown.has(question.id))).map((section) => (
            <div key={section.id} className="card">
              <h3>{section.title}</h3>
              <div className="stack">
                {section.questions.filter((question) => shown.has(question.id)).map((question) => {
                  questionNumber++;
                  const stored = detail.answers.find((answer) => answer.questionId === question.id);
                  if (permissions.canConduct) {
                    return <QuestionInput key={question.id} auditId={id} question={question} number={questionNumber} answer={answers[question.id] ?? EMPTY} files={files} missing={touched && question.required && !answered(question.id)} disabled={busy} onChange={(answer) => setAnswers({ ...answers, [question.id]: answer })} onUploaded={(file) => setFiles((current) => new Map(current).set(file.id, file))} />;
                  }
                  return (
                    <div key={question.id} style={{ paddingBottom: '.8rem', borderBottom: '1px solid var(--border)' }}>
                      <div className="row between">
                        <strong>{questionNumber}. {question.text}</strong>
                        {stored?.score !== null && stored?.score !== undefined ? <StatusBadge tone={stored.score >= 1 ? 'g' : stored.score > 0 ? 'a' : 'r'}>{Math.round(stored.score * 100)}%</StatusBadge> : null}
                      </div>
                      {question.answerType === 'SIGNATURE' && stored?.value ? <img src={stored.value} alt="Signature" style={{ maxWidth: 300, border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }} /> : <div>{describeStored(detail, question.id, stored?.value ?? null)}</div>}
                      {stored?.comment ? <div className="cell-sub">“{stored.comment}”</div> : null}
                      {stored?.evidenceIds.map((fileId) => <div key={fileId} className="cell-sub">📎 {files.get(fileId)?.fileName ?? 'Attached file'}</div>)}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {permissions.canConduct ? (
            <div className="card" style={{ position: 'sticky', bottom: 8 }}>
              {submitError ? <div className="alert r" role="alert">{submitError}</div> : null}
              <div className="row between">
                <span className="muted">{unanswered ? `${unanswered} required question${unanswered === 1 ? '' : 's'} still to answer` : 'Everything required is answered'}</span>
                <div className="row">
                  <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.audits.saveAnswers(id, payload()), 'Progress saved.')}>Save and carry on later</button>
                  <button type="button" className="btn primary" disabled={busy} onClick={() => { setTouched(true); void run(() => services.audits.submit(id, payload()), 'Audit submitted for review.'); }}>{busy ? 'Working…' : 'Submit the audit'}</button>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="stack">
          <div className="card">
            <h3>Findings {detail.findings.length ? `(${detail.findings.length})` : ''}</h3>
            {!detail.findings.length ? <p className="muted" style={{ margin: 0 }}>{closed && detail.status !== 'CANCELLED' ? 'No findings: everything scored full marks.' : 'Findings appear automatically when the audit is submitted and an answer falls short. Each one gets a corrective action once the audit is approved.'}</p> : null}
            <ul className="timeline">
              {detail.findings.map((finding) => (
                <li key={finding.id} style={{ flexDirection: 'column', gap: '.2rem' }}>
                  <div className="row between"><strong>{finding.title}</strong><StatusBadge tone={FINDING_TONES[finding.severity]}>{finding.severity.toLowerCase()}</StatusBadge></div>
                  <div className="cell-sub">{finding.reference}</div>
                  {finding.description ? <div>{finding.description}</div> : null}
                  {finding.actions.length ? (
                    <div className="row small-text" style={{ gap: '.5rem' }}>
                      {finding.actions.map((action) => <Link key={action.id} href={`/actions/detail/?id=${action.id}`}>{action.reference} <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></Link>)}
                    </div>
                  ) : canRaiseAction && (detail.status === 'SUBMITTED' || detail.status === 'APPROVED') ? (
                    <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setRaiseFor(finding)}>Raise a corrective action</button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
          <AttachmentsPanel entityType="Audit" entityId={detail.id} careHomeId={detail.careHomeId} title="Evidence and files" canEdit={permissions.canConduct} />
          <AuditTrail entityType="Audit" entityId={detail.id} refreshKey={comments.length + detail.findings.length} defaultOpen={false} />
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
      {raiseFor ? <RaiseActionPanel seed={{ sourceType: 'AUDIT_FINDING', sourceId: raiseFor.id, careHomeId: detail.careHomeId, title: `Put right: ${raiseFor.title}`.slice(0, 160), priority: raiseFor.severity, sourceLabel: `${raiseFor.reference} (${detail.reference})` }} onClose={() => setRaiseFor(null)} onRaised={load} /> : null}
      {followUp ? <FollowUpAuditDialog auditId={id} mode={followUp} onClose={() => setFollowUp(null)} onScheduled={(newId) => router.push(`/audits/detail/?id=${newId}`)} /> : null}
      {dialog ? <AuditDecisionDialog auditId={id} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
    </>
  );
}

export default function AuditDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
