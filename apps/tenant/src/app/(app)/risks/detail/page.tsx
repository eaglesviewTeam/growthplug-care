'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, RiskDetail, RiskScoringModelView } from '@growthplug-care/shared-types';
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
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { RiskFormPanel } from '../../../../components/risks/RiskFormPanel';
import { RiskStatusDialog } from '../../../../components/risks/RiskStatusDialog';
import { CONTROL_EFFECTIVENESS_LABELS, RISK_STATUS_TONES } from '../../../../constants/risks';
import type { RiskStatusChange } from '../../../../interfaces/risk.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<RiskDetail | null>(null);
  const [model, setModel] = useState<RiskScoringModelView | null>(null);
  const [problem, setProblem] = useState('');
  const [history, setHistory] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<RiskStatusChange | 'REVIEW' | null>(null);
  const [editing, setEditing] = useState(false);
  const [raising, setRaising] = useState(false);
  const canEdit = usePermission('risk:edit', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.risks.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.risks.activity(id).then(setHistory).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    services.risks.scoringModel().then(setModel).catch(() => undefined);
  }, []);

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setHistory(await services.risks.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/risks/">Back to risks</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const likelihoodLabel = model?.likelihoodLabels[detail.likelihood - 1];
  const impactLabel = model?.impactLabels[detail.impact - 1];
  const isClosed = detail.status === 'CLOSED';

  return (
    <>
      <PageHeader
        title={detail.title}
        subtitle={`${detail.reference} · ${detail.careHomeName} · ${detail.category}`}
        actions={
          <>
            <Link href="/risks/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button> : null}
            {permissions.canEdit ? <button type="button" className="btn primary" onClick={() => setDialog('REVIEW')}>Mark as reviewed</button> : null}
            {permissions.canEdit && detail.status === 'OPEN' ? <button type="button" className="btn" onClick={() => setDialog('MITIGATING')}>Being reduced</button> : null}
            {canEdit && !isClosed && detail.status !== 'ACCEPTED' ? <button type="button" className="btn" onClick={() => setDialog('ACCEPTED')}>Accept</button> : null}
            {permissions.canClose && !isClosed ? <button type="button" className="btn danger" onClick={() => setDialog('CLOSED')}>Close</button> : null}
            {canEdit && (isClosed || detail.status === 'ACCEPTED') ? <button type="button" className="btn" onClick={() => setDialog('OPEN')}>Reopen</button> : null}
          </>
        }
      />
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem', alignItems: 'center' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={RISK_STATUS_TONES} value={detail.status} /></div>
              <div><div className="muted small-text">Owner</div><strong>{detail.ownerName}</strong></div>
              <div><div className="muted small-text">Plan carried out by</div><strong>{detail.actionOwnerName ?? 'Not decided'}</strong></div>
              <div><div className="muted small-text">Next review</div><strong className={detail.isReviewOverdue ? 'tone-r' : undefined}>{isClosed ? '—' : formatDate(detail.reviewDate)}{detail.isReviewOverdue ? ` · ${describeDue(detail.reviewDate)}` : ''}</strong></div>
              <div><div className="muted small-text">Identified</div><strong>{formatDate(detail.identifiedAt)}</strong></div>
            </div>
            <h3 style={{ marginTop: '1rem' }}>What could go wrong</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{detail.description}</p>
          </div>

          <div className="card">
            <h3>How serious is it?</h3>
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div>
                <div className="muted small-text">Before controls</div>
                <div className="row" style={{ gap: '.4rem' }}><strong style={{ fontSize: '1.6rem' }}>{detail.inherentScore}</strong><StatusFrom map={RISK_LEVEL_TONES} value={detail.inherentBand} /></div>
                <div className="cell-sub">Likelihood {detail.likelihood}{likelihoodLabel ? ` (${likelihoodLabel})` : ''} × impact {detail.impact}{impactLabel ? ` (${impactLabel})` : ''}</div>
              </div>
              <div>
                <div className="muted small-text">After controls</div>
                <div className="row" style={{ gap: '.4rem' }}><strong style={{ fontSize: '1.6rem' }}>{detail.residualScore}</strong><StatusFrom map={RISK_LEVEL_TONES} value={detail.residualBand} /></div>
                <div className="cell-sub">{CONTROL_EFFECTIVENESS_LABELS[detail.controlEffectiveness]}</div>
              </div>
            </div>
            <h3 style={{ marginTop: '1rem' }}>Controls in place</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{detail.existingControls ?? <span className="muted">None recorded.</span>}</p>
            <h3>Plan to reduce the risk</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0, marginBottom: 0 }}>{detail.mitigationPlan ?? <span className="muted">No plan recorded yet.</span>}</p>
          </div>

          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Corrective actions {detail.linkedActions.length ? `(${detail.linkedActions.length})` : ''}</h3>{permissions.canRaiseAction ? <button type="button" className="btn small" onClick={() => setRaising(true)}>Raise an action</button> : null}</div>
            {!detail.linkedActions.length ? <p className="muted" style={{ marginBottom: 0 }}>No actions raised for this risk yet.</p> : null}
            <ul className="timeline">
              {detail.linkedActions.map((action) => <li key={action.id}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={action.status} /></li>)}
            </ul>
          </div>
        </div>

        <div className="stack">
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
      {dialog ? <RiskStatusDialog riskId={id} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
      {editing && model ? <RiskFormPanel risk={detail} model={model} onClose={() => setEditing(false)} onSaved={load} /> : null}
      {raising ? <RaiseActionPanel seed={{ sourceType: 'RISK', sourceId: id, title: `Reduce risk: ${detail.title}`.slice(0, 160), careHomeId: detail.careHomeId, priority: detail.residualBand, sourceLabel: `${detail.reference} · ${detail.title}` }} onClose={() => setRaising(false)} onRaised={load} /> : null}
    </>
  );
}

export default function RiskDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
