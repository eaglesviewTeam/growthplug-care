'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { OUTBREAK_STATUSES, OUTBREAK_STATUS_LABELS, OUTBREAK_TYPE_LABELS, type ActivityView, type IpcOutbreakDetail, type OutbreakStatus } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { OutbreakDialog } from '../../../../../components/housekeeping/OutbreakDialog';
import { OutbreakPanel } from '../../../../../components/housekeeping/OutbreakPanel';
import { OUTBREAK_STATUS_TONES } from '../../../../../constants/housekeeping';
import type { OutbreakDialogMode } from '../../../../../interfaces/housekeeping.interface';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

const STEP_BUTTONS: Record<Exclude<OutbreakStatus, 'SUSPECTED'>, string> = { CONFIRMED: 'Confirm the outbreak', CONTAINED: 'Mark as contained', CLOSED: 'Close the outbreak' };

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [outbreak, setOutbreak] = useState<IpcOutbreakDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [dialog, setDialog] = useState<OutbreakDialogMode | null>(null);
  const [editing, setEditing] = useState(false);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    if (!id) return;
    services.housekeeping.outbreak(id).then(setOutbreak).catch((error) => setProblem(messageOf(error)));
    services.housekeeping.outbreakActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.housekeeping.commentOnOutbreak(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/housekeeping/outbreaks/">Back to outbreaks</Link></p></div>;
  if (!outbreak) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = outbreak;
  const open = outbreak.status !== 'CLOSED';
  const current = OUTBREAK_STATUSES.indexOf(outbreak.status);
  return (
    <>
      <PageHeader
        title={`${outbreak.reference} · ${outbreak.title}`}
        subtitle={`${outbreak.careHomeName} · ${OUTBREAK_TYPE_LABELS[outbreak.type]} · started ${formatDate(outbreak.startedAt)}`}
        actions={
          <>
            <Link href="/housekeeping/outbreaks/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Update counts and measures</button> : null}
            {permissions.canEdit && !outbreak.reportedToAuthorityAt ? <button type="button" className="btn" onClick={() => setDialog('AUTHORITY')}>Record report to the authority</button> : null}
            {permissions.nextStatuses.map((next) => (
              <button key={next} type="button" className={`btn ${next === 'CLOSED' ? '' : 'primary'}`} onClick={() => setDialog(next as OutbreakDialogMode)}>{STEP_BUTTONS[next as Exclude<OutbreakStatus, 'SUSPECTED'>]}</button>
            ))}
          </>
        }
      />
      <div className="card">
        <ol className="row" style={{ listStyle: 'none', padding: 0, margin: 0, gap: '.5rem', flexWrap: 'wrap' }} aria-label="Outbreak progress">
          {OUTBREAK_STATUSES.map((step, index) => (
            <li key={step} aria-current={index === current ? 'step' : undefined} className={`badge ${index < current ? 'g' : index === current ? 'b' : 'n'}`} style={{ minHeight: 32 }}>
              {index < current ? '✓ ' : `${index + 1}. `}{OUTBREAK_STATUS_LABELS[step]}
              <span className="sr-only">{index < current ? ' (done)' : index === current ? ' (current)' : ' (to do)'}</span>
            </li>
          ))}
        </ol>
      </div>
      {outbreak.authorityReportingExpected ? (
        <div className="alert a" role="status" style={{ marginTop: '1rem' }}><span><strong>Reporting expected:</strong> this outbreak is confirmed and the report to the authority has not been recorded yet.</span></div>
      ) : null}

      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={OUTBREAK_STATUS_TONES} value={outbreak.status} /></div>
              <div><div className="muted small-text">Residents affected</div><strong>{outbreak.residentsAffected}</strong></div>
              <div><div className="muted small-text">Staff affected</div><strong>{outbreak.staffAffected}</strong></div>
              <div><div className="muted small-text">Isolation</div><strong>{outbreak.isolationInPlace ? 'In place' : 'Not in place'}</strong></div>
              <div><div className="muted small-text">Area</div><strong>{outbreak.area ?? 'Not given'}</strong></div>
              <div><div className="muted small-text">Leading the response</div><strong>{outbreak.leadName ?? 'Not decided'}</strong></div>
              <div><div className="muted small-text">Told the authority</div><strong>{outbreak.reportedToAuthorityAt ? `${formatDate(outbreak.reportedToAuthorityAt)}${outbreak.authorityReference ? ` (${outbreak.authorityReference})` : ''}` : 'Not yet'}</strong></div>
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Control measures</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{outbreak.controlMeasures ?? <span className="muted">None recorded yet.</span>}</p>
          </div>
          {outbreak.status === 'CLOSED' ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Closure</h3>
              <p><strong>Closed {formatDate(outbreak.closedAt)}.</strong> {outbreak.closureNotes}</p>
              {outbreak.lessonsLearned ? <p style={{ marginBottom: 0 }}><strong>Lessons learned:</strong> {outbreak.lessonsLearned}</p> : null}
            </div>
          ) : null}
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Notes and history</h3>
          {open ? <><TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} /><button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button></> : null}
          <ul className="timeline" style={{ marginTop: '1rem' }}>
            {comments.length ? comments.map((entry) => <li key={entry.id}><strong>{entry.authorName ?? 'System'}</strong> <span className="muted small-text">{formatDateTime(entry.createdAt)}</span><div>{entry.body}</div></li>) : <li className="muted">Nothing yet.</li>}
          </ul>
        </div>
      </div>
      {dialog ? <OutbreakDialog outbreak={outbreak} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
      {editing ? <OutbreakPanel outbreak={outbreak} onClose={() => setEditing(false)} onSaved={load} /> : null}
    </>
  );
}

export default function OutbreakDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
