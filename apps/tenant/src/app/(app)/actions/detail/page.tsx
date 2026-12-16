'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, CorrectiveActionDetail } from '@growthplug-care/shared-types';
import {
  ACTION_STATUS_TONES,
  PageHeader,
  RISK_LEVEL_TONES,
  StatusFrom,
  TextAreaField,
  describeDue,
  formatDate,
  formatDateTime,
  toast,
} from '@growthplug-care/shared-ui';
import { ActionChecklist } from '../../../../components/actions/ActionChecklist';
import { ActionDialog } from '../../../../components/actions/ActionDialog';
import { ActionEditPanel } from '../../../../components/actions/ActionEditPanel';
import { AttachmentsPanel } from '../../../../components/attachments/AttachmentsPanel';
import { AuditTrail } from '../../../../components/attachments/AuditTrail';
import type { ActionDialogMode } from '../../../../interfaces/action.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [action, setAction] = useState<CorrectiveActionDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [dialog, setDialog] = useState<ActionDialogMode | null>(null);
  const [history, setHistory] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [trailKey, setTrailKey] = useState(0);
  const canAddEvidence = usePermission('evidence:create', action?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.actions.get(id).then(setAction).catch((error) => setProblem(messageOf(error)));
    services.actions.activity(id).then(setHistory).catch(() => undefined);
    setTrailKey((value) => value + 1);
  }, [id]);
  useEffect(load, [load]);

  const ticked = (updated: CorrectiveActionDetail) => { setAction(updated); setTrailKey((value) => value + 1); };

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setHistory(await services.actions.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/actions/">Back to actions</Link></p></div>;
  if (!action) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = action;
  const settled = ['VERIFIED', 'CLOSED', 'CANCELLED', 'SUBMITTED'].includes(action.status);
  const nextStep =
    action.status === 'OPEN' ? 'This action has no owner yet. Someone who assigns work needs to choose who will do it.'
    : action.status === 'SUBMITTED' ? 'The work is done and waiting for someone other than the owner to check it.'
    : action.status === 'VERIFIED' ? 'Checked and accepted. It can now be closed.'
    : action.status === 'REJECTED' ? 'Sent back for correction. The owner needs to put it right and submit it again.'
    : null;

  return (
    <>
      <PageHeader
        title={action.title}
        subtitle={`${action.reference} · ${action.careHomeName}`}
        actions={
          <>
            <Link href="/actions/" className="btn">Back</Link>
            {permissions.canEdit && !['CLOSED', 'CANCELLED'].includes(action.status) ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button> : null}
            {permissions.canAssign ? <button type="button" className="btn" onClick={() => setDialog('assign')}>{action.ownerId ? 'Reassign' : 'Assign an owner'}</button> : null}
            {permissions.canWork ? <button type="button" className="btn" onClick={() => setDialog('progress')}>Record progress</button> : null}
            {permissions.canWork ? <button type="button" className="btn primary" onClick={() => setDialog('submit')}>Submit for verification</button> : null}
            {permissions.canVerify ? <><button type="button" className="btn primary" onClick={() => setDialog('verify')}>Verify</button><button type="button" className="btn danger" onClick={() => setDialog('reject')}>Send back</button></> : null}
            {permissions.canClose ? <button type="button" className="btn primary" onClick={() => setDialog('close')}>Close</button> : null}
            {permissions.canReopen ? <button type="button" className="btn" onClick={() => setDialog('reopen')}>Reopen</button> : null}
            {permissions.canCancel ? <button type="button" className="btn" onClick={() => setDialog('cancel')}>Cancel action</button> : null}
          </>
        }
      />
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem', alignItems: 'center' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></div>
              <div><div className="muted small-text">Priority</div><StatusFrom map={RISK_LEVEL_TONES} value={action.priority} /></div>
              {action.riskLevel ? <div><div className="muted small-text">Risk</div><StatusFrom map={RISK_LEVEL_TONES} value={action.riskLevel} /></div> : null}
              <div><div className="muted small-text">Owner</div><strong>{action.ownerName ?? 'Not assigned'}</strong></div>
              <div><div className="muted small-text">Responsible manager</div><strong>{action.managerName ?? '—'}</strong></div>
              <div><div className="muted small-text">Due</div><strong className={action.isOverdue ? 'tone-r' : undefined}>{formatDate(action.dueDate)}{action.isOverdue ? ` · ${describeDue(action.dueDate)}` : ''}</strong></div>
              <div><div className="muted small-text">Raised</div><strong>{formatDate(action.raisedAt)}</strong></div>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <div className="row between small-text"><span className="muted">Progress</span><strong>{action.progress}%</strong></div>
              <progress value={action.progress} max={100} aria-label="Progress" style={{ width: '100%' }} />
            </div>
            {nextStep ? <div className={`alert ${action.status === 'REJECTED' || action.status === 'OPEN' ? 'a' : 'b'}`} style={{ marginTop: '.8rem', marginBottom: 0 }}><span>{nextStep}</span></div> : null}
            {action.status === 'REJECTED' && action.verificationComments ? <p style={{ marginBottom: 0 }}><strong>Why it was sent back:</strong> {action.verificationComments}</p> : null}
          </div>

          <div className="card">
            {action.sourceLink ? <p style={{ marginTop: 0 }}><span className="muted">Raised from</span> <Link href={action.sourceLink}>{action.sourceTitle ?? action.sourceReference ?? 'the source record'}</Link>{action.sourceReference ? <span className="muted"> ({action.sourceReference})</span> : null}</p> : null}
            <h3>What needs putting right</h3>
            <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{action.description ?? <span className="muted">No details were added.</span>}</p>
            <h3>Root cause</h3>
            <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{action.rootCause ?? <span className="muted">No root cause recorded.</span>}</p>
            <h3>Action plan</h3>
            <ActionChecklist actionId={action.id} kind="PLAN" items={action.checklist} canTick={permissions.canWork || permissions.canEdit} emptyText="No plan has been written yet." onChanged={ticked} />
            <h3 style={{ marginTop: '1rem' }}>How it will be verified</h3>
            <ActionChecklist actionId={action.id} kind="VERIFICATION" items={action.checklist} canTick={permissions.canWork || permissions.canVerify} emptyText="Not specified." onChanged={ticked} />
            <h3 style={{ marginTop: '1rem' }}>Staff training required</h3>
            {action.trainingStaff.length ? <p style={{ marginTop: 0, marginBottom: 0 }}>{action.trainingStaff.map((person) => person.displayName).join(', ')}</p> : <p className="muted" style={{ margin: 0 }}>None.</p>}
            {action.risk ? <p style={{ marginBottom: 0 }}><span className="muted">Risk assessment:</span> <Link href={`/risks/detail/?id=${action.risk.id}`}>{action.risk.reference} · {action.risk.title}</Link></p> : null}
          </div>

          {action.verifiedAt || action.closedAt ? (
            <div className="card">
              <h3>Verification and closure</h3>
              {action.verifiedAt ? <p style={{ marginTop: 0 }}>Verified by <strong>{action.verifiedByName}</strong> on {formatDate(action.verifiedAt)}.{action.verificationComments ? ` “${action.verificationComments}”` : ''}</p> : null}
              {action.closedAt ? <p style={{ marginBottom: 0 }}>Closed on {formatDate(action.closedAt)}.{action.closureComments ? ` “${action.closureComments}”` : ''}</p> : null}
            </div>
          ) : null}
          {action.status === 'CANCELLED' && action.closureComments ? <div className="card"><h3>Cancelled</h3><p style={{ margin: 0 }}>{action.closureComments}</p></div> : null}
        </div>

        <div className="stack">
          <AttachmentsPanel entityType="CorrectiveAction" entityId={action.id} careHomeId={action.careHomeId} canEdit={canAddEvidence && !settled} />
          <AuditTrail entityType="CorrectiveAction" entityId={action.id} refreshKey={trailKey} />
          <div className="card">
            <h3>History and notes</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {history.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {editing ? <ActionEditPanel action={action} onClose={() => setEditing(false)} onSaved={load} /> : null}
      {dialog ? <ActionDialog action={action} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
    </>
  );
}

export default function ActionDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
