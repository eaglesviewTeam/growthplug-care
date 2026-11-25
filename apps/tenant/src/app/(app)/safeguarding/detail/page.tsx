'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, SafeguardingDetail, SafeguardingStatus } from '@growthplug-care/shared-types';
import { ACTION_STATUS_TONES, PageHeader, RISK_LEVEL_TONES, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { AccessHistoryPanel } from '../../../../components/safeguarding/AccessHistoryPanel';
import { AssignLeadDialog } from '../../../../components/safeguarding/AssignLeadDialog';
import { CaseEvidence } from '../../../../components/safeguarding/CaseEvidence';
import { CaseSections } from '../../../../components/safeguarding/CaseSections';
import { CaseStepper } from '../../../../components/safeguarding/CaseStepper';
import { ReferralPanel } from '../../../../components/safeguarding/ReferralPanel';
import { TransitionDialog } from '../../../../components/safeguarding/TransitionDialog';
import { SAFEGUARDING_ACTION_NOTICE, SAFEGUARDING_STATUS_TONES, SAFEGUARDING_TRANSITION_COPY } from '../../../../constants/safeguarding';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<SafeguardingDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [target, setTarget] = useState<SafeguardingStatus | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [raisingAction, setRaisingAction] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const bumpHistory = () => setHistoryKey((value) => value + 1);

  const load = useCallback(() => {
    if (!id) return;
    services.safeguarding.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.safeguarding.activity(id).then(setComments).catch(() => undefined);
    bumpHistory();
  }, [id]);
  useEffect(load, [load]);

  const changed = (next: SafeguardingDetail) => {
    setDetail(next);
    bumpHistory();
  };

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.safeguarding.comment(id, comment.trim()));
      setComment('');
      bumpHistory();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/safeguarding/">Back to safeguarding</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const closed = detail.status === 'CLOSED';

  return (
    <>
      <PageHeader
        title={`Safeguarding case ${detail.reference}`}
        subtitle={`${detail.concernCategory} · ${detail.careHomeName}`}
        actions={
          <>
            <Link href="/safeguarding/" className="btn">Back</Link>
            {permissions.canAssign ? <button type="button" className="btn" onClick={() => setAssigning(true)}>{detail.leadName ? 'Change lead' : 'Choose a lead'}</button> : null}
            {detail.allowedTransitions.filter((step) => (step === 'CLOSED' || closed ? permissions.canClose : permissions.canEdit)).map((step) => (
              <button key={step} type="button" className={`btn ${step === 'CLOSED' ? '' : 'primary'}`} onClick={() => setTarget(step)}>{closed ? 'Reopen the case' : SAFEGUARDING_TRANSITION_COPY[step].button}</button>
            ))}
          </>
        }
      />
      <div className="alert b" role="note"><span><strong>Restricted.</strong> Do not share what is on this page. Every time it is opened or changed, it is recorded.</span></div>
      <div className="card"><CaseStepper status={detail.status} /></div>
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem', alignItems: 'center' }}>
              <div><div className="muted small-text">Stage</div><StatusFrom map={SAFEGUARDING_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">Seriousness</div><StatusFrom map={RISK_LEVEL_TONES} value={detail.severity} /></div>
              <div><div className="muted small-text">Lead</div><strong>{detail.leadName ?? 'Not yet chosen'}</strong></div>
              <div><div className="muted small-text">Raised</div><strong>{formatDate(detail.raisedAt)}</strong></div>
            </div>
            <h3>About {detail.individualName}{detail.individualReference ? ` (${detail.individualReference})` : ''}</h3>
            {detail.occurredAt ? <p className="muted small-text">Happened {formatDateTime(detail.occurredAt)}</p> : null}
            <p style={{ whiteSpace: 'pre-wrap' }}>{detail.description}</p>
            {detail.protectiveActions ? <><strong>Steps taken to keep them safe</strong><p style={{ whiteSpace: 'pre-wrap' }}>{detail.protectiveActions}</p></> : null}
            <p className="muted small-text" style={{ marginBottom: 0 }}>
              {detail.reporterHidden ? 'Raised in confidence. The reporter’s name is hidden.' : `Raised by ${detail.reporterName}${detail.isConfidential ? ' (confidential report)' : ''}.`}
            </p>
            {closed ? <div className="alert g" style={{ marginTop: '.8rem', marginBottom: 0 }}><span><strong>Closed{detail.closedAt ? ` on ${formatDate(detail.closedAt)}` : ''}{detail.closedByName ? ` by ${detail.closedByName}` : ''}.</strong> {detail.outcome ? `Outcome: ${detail.outcome}. ` : ''}{detail.closureComments ?? ''}</span></div> : null}
          </div>
          <ReferralPanel key={`${detail.referral.status}-${detail.referral.date}`} detail={detail} onChanged={changed} />
          <CaseSections key={`${detail.status}-${detail.reviewDate}`} detail={detail} onChanged={changed} />
        </div>
        <div className="stack">
          <CaseEvidence caseId={id} canAdd={permissions.canEdit} onChanged={bumpHistory} />
          <div className="card">
            <div className="row between">
              <h3 style={{ margin: 0 }}>Follow-up actions {detail.linkedActions.length ? `(${detail.linkedActions.length})` : ''}</h3>
              {permissions.canRaiseAction && !closed ? <button type="button" className="btn small" onClick={() => setRaisingAction(true)}>Raise an action</button> : null}
            </div>
            {!detail.linkedActions.length ? <p className="muted small-text" style={{ marginBottom: 0 }}>No corrective actions yet.</p> : (
              <ul className="timeline">
                {detail.linkedActions.map((action) => <li key={action.id}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></li>)}
              </ul>
            )}
          </div>
          <div className="card">
            <h3>Case conversation</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
          {permissions.canViewHistory ? <AccessHistoryPanel caseId={id} refreshKey={historyKey} /> : null}
        </div>
      </div>
      {target ? <TransitionDialog detail={detail} target={target} onClose={() => setTarget(null)} onDone={changed} /> : null}
      {assigning ? <AssignLeadDialog detail={detail} onClose={() => setAssigning(false)} onDone={changed} /> : null}
      {raisingAction ? <RaiseActionPanel seed={{ sourceType: 'SAFEGUARDING', sourceId: detail.id, careHomeId: detail.careHomeId, title: `Safeguarding follow-up for ${detail.reference}`, priority: detail.severity, sourceLabel: `${detail.reference}. ${SAFEGUARDING_ACTION_NOTICE}` }} onClose={() => setRaisingAction(false)} onRaised={load} /> : null}
    </>
  );
}

export default function SafeguardingDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
