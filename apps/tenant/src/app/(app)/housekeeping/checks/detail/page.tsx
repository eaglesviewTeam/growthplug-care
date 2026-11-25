'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, CleaningCheckDetail } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { CheckCompletionList } from '../../../../../components/housekeeping/CheckCompletionList';
import { CHECK_RESULT_TONES, CHECK_STATE_TONES } from '../../../../../constants/housekeeping';
import type { CheckAnswerForm } from '../../../../../interfaces/housekeeping.interface';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [check, setCheck] = useState<CleaningCheckDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [answers, setAnswers] = useState<CheckAnswerForm[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    if (!id) return;
    services.housekeeping.check(id).then((row) => {
      setCheck(row);
      setAnswers(row.results.map((item) => ({ itemId: item.id, result: item.result ?? '', note: item.note ?? '' })));
    }).catch((caught) => setProblem(messageOf(caught)));
    services.housekeeping.checkActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function complete() {
    if (!check) return;
    const unanswered = answers.filter((answer) => !answer.result).length;
    if (unanswered) return setError(`Answer every line: ${unanswered} still to do.`);
    const missingNote = answers.find((answer) => answer.result === 'FAIL' && !answer.note.trim());
    if (missingNote) return setError('Say what was wrong with each line that failed.');
    setBusy(true);
    setError('');
    try {
      const done = await services.housekeeping.completeCheck(id, { answers: answers.map((answer) => ({ itemId: answer.itemId, result: answer.result, note: answer.note.trim() || undefined })), notes: notes.trim() || undefined });
      setCheck(done);
      toast(done.passed ? `Check passed with ${done.score}%.` : `Check failed with ${done.score}%.`, done.passed ? 'info' : 'error');
      load();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    try {
      setCheck(await services.housekeeping.verifyCheck(id));
      toast('Check verified.');
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function raiseAction() {
    setBusy(true);
    try {
      const action = await services.housekeeping.raiseCheckAction(id);
      toast(`Action ${action.reference} raised.`);
      load();
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.housekeeping.commentOnCheck(id, comment.trim()));
      setComment('');
    } catch (caught) {
      toast(messageOf(caught), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/housekeeping/">Back to checks</Link></p></div>;
  if (!check) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 260 }} /></div>;

  const { permissions } = check;
  return (
    <>
      <PageHeader
        title={check.area}
        subtitle={`${check.careHomeName} · due ${formatDate(check.scheduledFor)}${check.isSpotCheck ? ' · Spot check' : check.scheduleTitle ? ` · ${check.scheduleTitle}` : ''}`}
        actions={
          <>
            <Link href="/housekeeping/" className="btn">Back</Link>
            {permissions.canVerify ? <button type="button" className="btn primary" onClick={verify} disabled={busy}>Verify this check</button> : null}
            {permissions.canRaiseAction ? <button type="button" className="btn" onClick={raiseAction} disabled={busy}>Raise a corrective action</button> : null}
          </>
        }
      />
      <div className="card">
        <div className="grid auto" style={{ gap: '1rem' }}>
          <div><div className="muted small-text">State</div><StatusFrom map={CHECK_STATE_TONES} value={check.state} /></div>
          <div><div className="muted small-text">Who</div><strong>{check.completedByName ?? check.assigneeName ?? 'Anyone on the team'}</strong></div>
          {check.passed !== null ? <div><div className="muted small-text">Result</div><StatusFrom map={CHECK_RESULT_TONES} value={check.passed ? 'PASS' : 'FAIL'} /> <strong>{check.score}%</strong> <span className="muted small-text">(pass mark {check.passMark}%)</span></div> : null}
          {check.verifiedAt ? <div><div className="muted small-text">Verified</div><strong>{formatDate(check.verifiedAt)}{check.verifiedByName ? ` by ${check.verifiedByName}` : ''}</strong></div> : null}
        </div>
      </div>

      <div className="grid two" style={{ marginTop: '1rem' }}>
        <div className="stack">
          {permissions.canComplete ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Do the check</h3>
              <CheckCompletionList items={check.results} answers={answers} onChange={setAnswers} disabled={busy} />
              <div style={{ marginTop: '1rem' }}><TextAreaField label="Anything else to add? (optional)" value={notes} onChange={setNotes} rows={2} /></div>
              {error ? <div className="alert r" role="alert" style={{ marginBottom: '1rem' }}>{error}</div> : null}
              <button type="button" className="btn primary" style={{ width: '100%', minHeight: 52, fontSize: '1.05rem' }} onClick={complete} disabled={busy}>{busy ? 'Saving…' : 'Finish the check'}</button>
            </div>
          ) : (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Results</h3>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {check.results.map((item) => (
                  <li key={item.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--border)' }}>
                    <div className="row" style={{ justifyContent: 'space-between', gap: '.5rem' }}>
                      <span>{item.label}{item.critical ? <span className="badge r" style={{ marginLeft: '.5rem' }}>Critical</span> : null}</span>
                      <span className={`badge ${item.result === 'PASS' ? 'g' : item.result === 'FAIL' ? 'r' : 'n'}`}>{item.result === 'PASS' ? 'Pass' : item.result === 'FAIL' ? 'Fail' : item.result === 'NA' ? 'N/A' : 'Not done'}</span>
                    </div>
                    {item.note ? <div className="cell-sub">{item.note}</div> : null}
                  </li>
                ))}
              </ul>
              {check.notes ? <p style={{ marginBottom: 0 }}><strong>Notes:</strong> {check.notes}</p> : null}
            </div>
          )}
        </div>
        <div className="stack">
          {check.actions.length ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Corrective actions</h3>
              {check.actions.map((action) => <div key={action.id} className="row" style={{ justifyContent: 'space-between' }}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link><StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></div>)}
            </div>
          ) : null}
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Notes and history</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline" style={{ marginTop: '1rem' }}>
              {comments.length ? comments.map((entry) => <li key={entry.id}><strong>{entry.authorName ?? 'System'}</strong> <span className="muted small-text">{formatDateTime(entry.createdAt)}</span><div>{entry.body}</div></li>) : <li className="muted">Nothing yet.</li>}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

export default function CheckDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
