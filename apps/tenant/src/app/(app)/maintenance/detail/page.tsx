'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ACTION_STATUS_TONES, PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { WORK_ORDER_TYPE_LABELS, type ActivityView, type WorkOrderDetail, type WorkOrderStatus } from '@growthplug-care/shared-types';
import { LinkedEvidence } from '../../../../components/assets/LinkedEvidence';
import { FollowUpDialog } from '../../../../components/maintenance/FollowUpDialog';
import { WorkOrderDialog } from '../../../../components/maintenance/WorkOrderDialog';
import { WorkOrderStepper } from '../../../../components/maintenance/WorkOrderStepper';
import { WORK_ORDER_PRIORITY_TONES, WORK_ORDER_STATUS_TONES } from '../../../../constants/maintenance';
import type { WorkOrderDialogMode } from '../../../../interfaces/maintenance.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

const money = (value: number) => `£${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface StepButton {
  key: string;
  label: string;
  /** A dialog to fill in, or a direct "start". */
  dialog?: WorkOrderDialogMode;
  danger?: boolean;
  primary?: boolean;
}

/** The buttons for the steps this person may take now, in plain words. */
function buttonsFor(detail: WorkOrderDetail): StepButton[] {
  const buttons: StepButton[] = [];
  for (const next of detail.permissions.nextSteps as WorkOrderStatus[]) {
    if (next === 'ASSIGNED') buttons.push({ key: 'assign', label: detail.status === 'ASSIGNED' ? 'Change who does it' : 'Assign', dialog: 'assign', primary: detail.status === 'REPORTED' });
    else if (next === 'IN_PROGRESS' && detail.status === 'COMPLETED') buttons.push({ key: 'reopen', label: 'Send back', dialog: 'reopen', danger: true });
    else if (next === 'IN_PROGRESS') buttons.push({ key: 'start', label: detail.status === 'AWAITING_PARTS' ? 'Resume work' : 'Start work', primary: true });
    else if (next === 'AWAITING_PARTS') buttons.push({ key: 'hold', label: 'Waiting for parts', dialog: 'hold' });
    else if (next === 'COMPLETED') buttons.push({ key: 'complete', label: 'Complete the job', dialog: 'complete', primary: true });
    else if (next === 'VERIFIED') buttons.push({ key: 'verify', label: 'Check and sign off', dialog: 'verify', primary: true });
    else if (next === 'CANCELLED') buttons.push({ key: 'cancel', label: 'Cancel', dialog: 'cancel', danger: true });
  }
  return buttons;
}

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<WorkOrderDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [dialog, setDialog] = useState<WorkOrderDialogMode | null>(null);
  const [followUpIndex, setFollowUpIndex] = useState<number | null>(null);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const canAddEvidence = usePermission('evidence:create', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.maintenance.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.maintenance.activity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function start() {
    setBusy(true);
    try {
      setDetail(await services.maintenance.start(id));
      toast('Work started.');
      services.maintenance.activity(id).then(setComments).catch(() => undefined);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.maintenance.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/maintenance/">Back to maintenance</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const finished = detail.status === 'VERIFIED' || detail.status === 'CANCELLED';
  const buttons = buttonsFor(detail);
  const afterDone = (updated: WorkOrderDetail) => { setDetail(updated); services.maintenance.activity(id).then(setComments).catch(() => undefined); };

  return (
    <>
      <PageHeader
        title={`${detail.reference} · ${detail.title}`}
        subtitle={`${WORK_ORDER_TYPE_LABELS[detail.type]} · ${detail.careHomeName}${detail.location ? ` · ${detail.location}` : ''}`}
        actions={
          <>
            <Link href="/maintenance/" className="btn">Back</Link>
            {buttons.map((button) => (
              <button key={button.key} type="button" disabled={busy} className={`btn ${button.danger ? 'danger' : button.primary ? 'primary' : ''}`} onClick={() => (button.dialog ? setDialog(button.dialog) : void start())}>{button.label}</button>
            ))}
          </>
        }
      />
      <div className="card"><WorkOrderStepper status={detail.status} /></div>
      {detail.isOverdue ? <div className="alert r" role="status" style={{ marginTop: '1rem' }}><span><strong>Overdue:</strong> this job was due on {detail.dueDate ? formatDate(detail.dueDate) : ''}.</span></div> : null}

      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Step</div><StatusFrom map={WORK_ORDER_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">Priority</div><StatusFrom map={WORK_ORDER_PRIORITY_TONES} value={detail.priority} /></div>
              <div><div className="muted small-text">Assigned to</div><strong>{detail.assigneeName ?? 'Nobody yet'}</strong></div>
              <div><div className="muted small-text">Finish by</div><strong>{detail.dueDate ? formatDate(detail.dueDate) : 'No date'}</strong></div>
              <div><div className="muted small-text">Reported by</div><strong>{detail.reportedByName}</strong></div>
              <div><div className="muted small-text">Reported on</div><strong>{formatDate(detail.createdAt)}</strong></div>
              {detail.assetId ? <div><div className="muted small-text">Asset</div><strong><Link href={`/assets/detail/?id=${detail.assetId}`}>{detail.assetName}</Link></strong></div> : null}
            </div>
          </div>
          {detail.description ? <div className="card"><h3>What was reported</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{detail.description}</p></div> : null}
          {detail.checklist.length ? (
            <div className="card">
              <h3>{detail.type === 'INSPECTION' ? 'Inspection items' : 'Checklist'}</h3>
              {detail.type === 'INSPECTION' && detail.inspectionPassed !== null ? <p><strong>{detail.inspectionPassed ? 'Passed: every item was fine.' : 'Failed: some items need putting right.'}</strong></p> : null}
              <ul className="timeline">
                {detail.checklist.map((item, index) => (
                  <li key={`${item.text}-${index}`}>
                    <div>
                      <strong>{item.result === 'PASS' ? '✓ Passed' : item.result === 'FAIL' ? '✕ Failed' : 'Not yet done'}</strong> · {item.text}
                      {item.note ? <div className="cell-sub">{item.note}</div> : null}
                      {item.followUpReference ? <div className="cell-sub">Follow-up raised: {item.followUpReference}</div> : null}
                      {detail.permissions.canFollowUp && item.result === 'FAIL' && !item.followUpReference ? <button type="button" className="btn small" style={{ marginTop: '.25rem' }} onClick={() => setFollowUpIndex(index)}>Follow up</button> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {detail.resolutionNotes ? (
            <div className="card">
              <h3>What was done</h3>
              <p style={{ whiteSpace: 'pre-wrap' }}>{detail.resolutionNotes}</p>
              <div className="cell-sub">
                {detail.labourHours !== null ? `${detail.labourHours} hours` : ''}{detail.cost !== null ? ` · ${money(detail.cost)}` : ''}{detail.completedAt ? ` · completed ${formatDate(detail.completedAt)}` : ''}
                {detail.verifiedByName ? ` · checked by ${detail.verifiedByName}${detail.verifiedAt ? ` on ${formatDate(detail.verifiedAt)}` : ''}` : ''}
              </div>
            </div>
          ) : null}
        </div>
        <div className="stack">
          <LinkedEvidence entityType="WorkOrder" entityId={detail.id} canAdd={canAddEvidence && !finished} title="Photos and reports" />
          {detail.actions.length ? (
            <div className="card">
              <h3>Corrective actions</h3>
              <ul className="timeline">
                {detail.actions.map((action) => <li key={action.id}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></li>)}
              </ul>
            </div>
          ) : null}
          <div className="card">
            <h3>Notes and history</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {dialog ? <WorkOrderDialog workOrder={detail} mode={dialog} onClose={() => setDialog(null)} onDone={afterDone} /> : null}
      {followUpIndex !== null ? <FollowUpDialog workOrder={detail} itemIndex={followUpIndex} onClose={() => setFollowUpIndex(null)} onDone={afterDone} /> : null}
    </>
  );
}

export default function WorkOrderDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
