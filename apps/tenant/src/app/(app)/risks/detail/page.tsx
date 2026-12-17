'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, CorrectiveActionSummary, RiskDetail, RiskScoringModelView } from '@growthplug-care/shared-types';
import {
  ACTION_STATUS_TONES,
  ModalDialog,
  PageHeader,
  SelectField,
  RISK_LEVEL_TONES,
  StatusFrom,
  TextAreaField,
  describeDue,
  formatDate,
  formatDateTime,
  toast,
} from '@growthplug-care/shared-ui';
import { AttachmentsPanel } from '../../../../components/attachments/AttachmentsPanel';
import { AuditTrail } from '../../../../components/attachments/AuditTrail';
import { RaiseActionPanel } from '../../../../components/actions/RaiseActionPanel';
import { RiskFormPanel } from '../../../../components/risks/RiskFormPanel';
import { RiskStatusDialog } from '../../../../components/risks/RiskStatusDialog';
import { CONTROL_EFFECTIVENESS_LABELS, RISK_STATUS_TONES } from '../../../../constants/risks';
import type { RiskStatusChange } from '../../../../interfaces/risk.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<RiskDetail | null>(null);
  const [model, setModel] = useState<RiskScoringModelView | null>(null);
  const [problem, setProblem] = useState('');
  const [history, setHistory] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<RiskStatusChange | 'REVIEW' | null>(null);
  const [editing, setEditing] = useState(false);
  const [raising, setRaising] = useState(false);
  const [linking, setLinking] = useState(false);
  const [candidates, setCandidates] = useState<CorrectiveActionSummary[]>([]);
  const [chosenAction, setChosenAction] = useState('');
  const [trailKey, setTrailKey] = useState(0);
  const canEdit = usePermission('risk:edit', detail?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.risks.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.risks.activity(id).then(setHistory).catch(() => undefined);
    setTrailKey((value) => value + 1);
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

  async function duplicate() {
    try {
      const copy = await services.risks.duplicate(id);
      toast(`${copy.reference} created as a copy.`);
      router.push(`/risks/detail/?id=${copy.id}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function openLinking() {
    setLinking(true);
    setChosenAction('');
    try {
      const result = await services.actions.list({ careHomeId: detail?.careHomeId, limit: 100 });
      const taken = new Set(detail?.linkedActions.map((action) => action.id));
      setCandidates(result.data.filter((action) => !taken.has(action.id)));
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function linkAction() {
    if (!chosenAction) return;
    try { await services.risks.linkAction(id, chosenAction); toast('Action linked.'); setLinking(false); load(); } catch (error) { toast(messageOf(error), 'error'); }
  }

  async function unlinkAction(actionId: string) {
    try { await services.risks.unlinkAction(id, actionId); load(); } catch (error) { toast(messageOf(error), 'error'); }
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
            {canEdit ? <button type="button" className="btn" onClick={duplicate}>Duplicate</button> : null}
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
                <div className="cell-sub">{detail.residualLikelihood && detail.residualImpact ? `Likelihood ${detail.residualLikelihood}${model?.likelihoodLabels[detail.residualLikelihood - 1] ? ` (${model.likelihoodLabels[detail.residualLikelihood - 1]})` : ''} × impact ${detail.residualImpact}${model?.impactLabels[detail.residualImpact - 1] ? ` (${model.impactLabels[detail.residualImpact - 1]})` : ''}` : CONTROL_EFFECTIVENESS_LABELS[detail.controlEffectiveness]}</div>
              </div>
            </div>
            <h3 style={{ marginTop: '1rem' }}>Controls in place</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{detail.existingControls ?? <span className="muted">None recorded.</span>}</p>
            <h3>Plan to reduce the risk</h3>
            <p style={{ whiteSpace: 'pre-wrap', marginTop: 0, marginBottom: 0 }}>{detail.mitigationPlan ?? <span className="muted">No plan recorded yet.</span>}</p>
          </div>

          <div className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>Corrective actions {detail.linkedActions.length ? `(${detail.linkedActions.length})` : ''}</h3>{permissions.canRaiseAction ? <div className="row"><button type="button" className="btn small" onClick={openLinking}>Link an existing action</button><button type="button" className="btn small" onClick={() => setRaising(true)}>Raise a new action</button></div> : null}</div>
            {!detail.linkedActions.length ? <p className="muted" style={{ marginBottom: 0 }}>No actions raised for this risk yet.</p> : null}
            <ul className="timeline">
              {detail.linkedActions.map((action) => <li key={action.id}><Link href={`/actions/detail/?id=${action.id}`}>{action.reference}</Link> <StatusFrom map={ACTION_STATUS_TONES} value={action.status} />{permissions.canRaiseAction ? <button type="button" className="btn small ghost" onClick={() => unlinkAction(action.id)}>Unlink</button> : null}</li>)}
            </ul>
          </div>
        </div>

        <div className="stack">
          <AttachmentsPanel entityType="Risk" entityId={id} careHomeId={detail.careHomeId} canEdit={false} key={editing ? 'editing' : 'viewing'} />
          <AuditTrail entityType="Risk" entityId={id} refreshKey={trailKey} />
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
      <ModalDialog open={linking} title="Link an existing action" onClose={() => setLinking(false)} footer={<><button type="button" className="btn" onClick={() => setLinking(false)}>Cancel</button><button type="button" className="btn primary" disabled={!chosenAction} onClick={linkAction}>Link action</button></>}>
        <SelectField label="Action" value={chosenAction} onChange={setChosenAction} placeholder={candidates.length ? 'Choose…' : 'No other actions in this home'} options={candidates.map((action) => ({ value: action.id, label: `${action.reference} · ${action.title}` }))} />
      </ModalDialog>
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
