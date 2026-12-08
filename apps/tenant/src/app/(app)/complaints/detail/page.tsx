'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, ComplaintDetail, ComplaintStatus } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { ComplaintEvidence } from '../../../../components/complaints/ComplaintEvidence';
import { ComplaintClosureCard, ComplaintFeedbackDetails } from '../../../../components/complaints/ComplaintFeedbackDetails';
import { ComplaintStepDialog } from '../../../../components/complaints/ComplaintStepDialog';
import { ComplaintStepper } from '../../../../components/complaints/ComplaintStepper';
import { SatisfactionPanel } from '../../../../components/complaints/SatisfactionPanel';
import { COMPLAINT_STATUS_TONES, DEADLINE_STATE_TONES, OUTCOME_LABELS } from '../../../../constants/complaints';
import type { ComplaintStepMode } from '../../../../interfaces/complaint.interface';
import { services } from '../../../../lib/api';
import { describeDeadline } from '../../../../lib/complaint-deadline';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

/** The button that records each next step. */
const STEP_BUTTONS: Partial<Record<ComplaintStatus, { mode: ComplaintStepMode; label: string }>> = {
  ACKNOWLEDGED: { mode: 'acknowledge', label: 'Acknowledge the complaint' },
  ASSIGNED: { mode: 'assign', label: 'Assign a handler' },
  INVESTIGATION: { mode: 'investigate', label: 'Start the investigation' },
  RESPONSE: { mode: 'respond', label: 'Record the response' },
  RESOLVED: { mode: 'resolve', label: 'Mark as resolved' },
  CLOSED: { mode: 'close', label: 'Close the complaint' },
};

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [dialog, setDialog] = useState<ComplaintStepMode | null>(null);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [raising, setRaising] = useState(false);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const canRaiseAction = usePermission('correctiveAction:create', detail?.careHomeId);
  const canAddEvidence = usePermission('evidence:create', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.complaints.get(id).then((row) => { setDetail(row); setNotes(row.investigationDetails ?? ''); }).catch((error) => setProblem(messageOf(error)));
    services.complaints.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function saveNotes() {
    setSavingNotes(true);
    try {
      setDetail(await services.complaints.update(id, { investigationDetails: notes }));
      toast('Investigation notes saved.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setSavingNotes(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.complaints.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/complaints/">Back to complaints</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const step = permissions.nextStep ? STEP_BUTTONS[permissions.nextStep] : undefined;
  const open = detail.status !== 'RESOLVED' && detail.status !== 'CLOSED';
  const bannerTone = detail.deadlineState === 'OVERDUE' ? 'r' : detail.deadlineState === 'DUE_SOON' ? 'a' : 'b';

  return (
    <>
      <PageHeader
        title={`${detail.reference} · ${detail.complainantName}`}
        subtitle={`${detail.careHomeName} · ${detail.category} · received ${formatDate(detail.receivedAt)}`}
        actions={
          <>
            <Link href="/complaints/" className="btn">Back</Link>
            {permissions.canAssign && detail.status !== 'RECEIVED' && detail.status !== 'ACKNOWLEDGED' ? <button type="button" className="btn" onClick={() => setDialog('assign')}>Change handler</button> : null}
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setDialog('communication')}>Record a conversation</button> : null}
            {permissions.canReopen ? <button type="button" className="btn danger" onClick={() => setDialog('reopen')}>Reopen</button> : null}
            {step ? <button type="button" className="btn primary" onClick={() => setDialog(step.mode)}>{step.label}</button> : null}
          </>
        }
      />
      <div className="card"><ComplaintStepper status={detail.status} /></div>
      {open ? (
        <div className={`alert ${bannerTone}`} role="status" style={{ marginTop: '1rem' }}>
          <span><strong>{DEADLINE_STATE_TONES[detail.deadlineState].label}:</strong> {describeDeadline(detail)}.{detail.reopenCount ? ` Reopened ${detail.reopenCount} time${detail.reopenCount === 1 ? '' : 's'}.` : ''}</span>
        </div>
      ) : null}

      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Step</div><StatusFrom map={COMPLAINT_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">Handler</div><strong>{detail.handlerName ?? 'Not assigned'}</strong></div>
              <div><div className="muted small-text">Acknowledge by</div><strong>{detail.acknowledgedAt ? `Done ${formatDate(detail.acknowledgedAt)}` : formatDate(detail.acknowledgementDue)}</strong></div>
              <div><div className="muted small-text">Reply by</div><strong>{detail.responseSentAt ? `Sent ${formatDate(detail.responseSentAt)}` : formatDate(detail.responseDeadline)}</strong></div>
              {detail.outcome ? <div><div className="muted small-text">Outcome</div><strong>{OUTCOME_LABELS[detail.outcome]}</strong></div> : null}
            </div>
          </div>
          <div className="card">
            <h3>The complaint</h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{detail.description}</p>
            {detail.desiredOutcome ? <p><strong>They would like:</strong> {detail.desiredOutcome}</p> : null}
            <div className="cell-sub">
              {detail.relationshipToResident ? `${detail.relationshipToResident}` : 'Relationship not given'}{detail.residentName ? ` of ${detail.residentName}` : ''}
              {detail.complainantEmail ? ` · ${detail.complainantEmail}` : ''}{detail.complainantPhone ? ` · ${detail.complainantPhone}` : ''}
            </div>
          </div>
          <ComplaintFeedbackDetails complaint={detail} />
          <div className="card">
            <h3>Investigation</h3>
            {permissions.canEdit ? (
              <>
                <TextAreaField label="What has been found out" value={notes} onChange={setNotes} rows={5} hint="Needed before the response can be recorded." />
                <button type="button" className="btn small" onClick={saveNotes} disabled={savingNotes || notes === (detail.investigationDetails ?? '')}>{savingNotes ? 'Saving…' : 'Save notes'}</button>
              </>
            ) : <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{detail.investigationDetails ?? <span className="muted">Nothing recorded yet.</span>}</p>}
            {detail.resolution ? <p style={{ whiteSpace: 'pre-wrap' }}><strong>Resolution:</strong> {detail.resolution}</p> : null}
            {detail.closedAt ? <p className="muted small-text" style={{ marginBottom: 0 }}>Closed on {formatDate(detail.closedAt)}</p> : null}
          </div>
          <div className="card">
            <h3>Communication log</h3>
            {!detail.communications.length ? <p className="muted" style={{ margin: 0 }}>Nothing recorded yet.</p> : null}
            <ul className="timeline">
              {detail.communications.map((entry) => (
                <li key={entry.id}>
                  <time>{formatDateTime(entry.occurredAt)}</time>
                  <div>
                    <strong>{entry.direction === 'INBOUND' ? 'From the complainant' : 'To the complainant'} · {entry.channel}</strong>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{entry.summary}</div>
                    <div className="cell-sub">Recorded by {entry.recordedByName}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="stack">
          <SatisfactionPanel complaint={detail} onSaved={load} />
          <ComplaintClosureCard complaint={detail} canEdit={permissions.canEdit} onSaved={setDetail} />
          <ComplaintEvidence complaintId={detail.id} canAdd={canAddEvidence && detail.status !== 'CLOSED'} />
          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Improvement actions</h3>{canRaiseAction ? <button type="button" className="btn small" onClick={() => setRaising(true)}>Raise an action</button> : null}</div>
            {!detail.actions.length ? <p className="muted" style={{ marginBottom: 0 }}>None raised. Raise one if the complaint shows something to put right.</p> : (
              <ul className="timeline">
                {detail.actions.map((action) => <li key={action.id}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></li>)}
              </ul>
            )}
          </div>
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
      {raising ? <RaiseActionPanel seed={{ sourceType: 'COMPLAINT', sourceId: detail.id, title: `Put right: ${detail.category}`.slice(0, 160), careHomeId: detail.careHomeId, sourceLabel: detail.reference }} onClose={() => setRaising(false)} onRaised={load} /> : null}
      {dialog ? <ComplaintStepDialog complaint={detail} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
    </>
  );
}

export default function ComplaintDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
