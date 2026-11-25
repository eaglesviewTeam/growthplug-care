'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ActivityView, InsightDetail } from '@growthplug-care/shared-types';
import { PageHeader, RISK_LEVEL_TONES, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { AcceptRiskPanel, ConvertActionPanel, DismissPanel } from '../../../../components/insights/InsightActionPanels';
import { InsightTabs } from '../../../../components/insights/InsightTabs';
import { INSIGHT_DISCLAIMER, INSIGHT_KIND_LABELS, INSIGHT_STATUS_TONES } from '../../../../constants/insights';
import type { InsightDialogMode } from '../../../../interfaces/insight.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [detail, setDetail] = useState<InsightDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [history, setHistory] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<InsightDialogMode | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    services.insights.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
    services.insights.activity(id).then(setHistory).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function acknowledge() {
    try {
      setDetail(await services.insights.acknowledge(id));
      toast('Marked as seen.');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setHistory(await services.insights.comment(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/insights/">Back to insights</Link></p></div>;
  if (!detail) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = detail;
  const figures = Object.entries(detail.figures);

  return (
    <>
      <PageHeader
        title={detail.title}
        subtitle={`${INSIGHT_KIND_LABELS[detail.kind]} · ${detail.careHomeName ?? 'Whole group'} · ${formatDate(detail.generatedAt)}`}
        actions={
          <>
            <Link href="/insights/" className="btn">Back</Link>
            {permissions.canAcknowledge ? <button type="button" className="btn" onClick={acknowledge}>Mark as seen</button> : null}
            {permissions.canRaiseAction ? <button type="button" className="btn primary" onClick={() => setDialog('action')}>Raise an action</button> : null}
            {permissions.canAddRisk ? <button type="button" className="btn" onClick={() => setDialog('risk')}>Add to risk register</button> : null}
            {detail.scheduleAudit ? <Link className="btn primary" href={`/audits/?schedule=true&templateId=${detail.scheduleAudit.templateId}&careHomeId=${detail.scheduleAudit.careHomeId}`}>Schedule this audit</Link> : null}
            {permissions.canDismiss ? <button type="button" className="btn danger" onClick={() => setDialog('dismiss')}>Dismiss</button> : null}
          </>
        }
      />
      <InsightTabs />
      <div className="alert b" role="note"><span>{INSIGHT_DISCLAIMER}</span></div>
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="row" style={{ marginBottom: '.6rem' }}>
              <StatusFrom map={RISK_LEVEL_TONES} value={detail.severity} />
              <StatusFrom map={INSIGHT_STATUS_TONES} value={detail.status} />
              {detail.score !== null ? <span className="muted small-text">Score {Math.round(detail.score)}</span> : null}
            </div>
            <p style={{ marginTop: 0 }}>{detail.summary}</p>
            {detail.recommendation ? <><h3>What to do</h3><p>{detail.recommendation}</p></> : null}
            {detail.actionNotes ? <p className="muted"><strong>{detail.status === 'DISMISSED' ? 'Why it was dismissed' : 'What was done'}:</strong> {detail.actionNotes}{detail.actionedByName ? ` (${detail.actionedByName}${detail.actedAt ? `, ${formatDateTime(detail.actedAt)}` : ''})` : ''}</p> : null}
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Records behind this</h3>
            {detail.references.length ? (
              <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
                {detail.references.map((reference) => (
                  <li key={`${reference.type}:${reference.id}`} style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}><Link href={reference.link}>{reference.reference}{reference.title && reference.title !== reference.reference ? `: ${reference.title}` : ''}</Link></li>
                ))}
              </ul>
            ) : <p className="muted" style={{ margin: 0 }}>This insight is a count only. The records behind it are not listed.</p>}
          </div>
          {figures.length ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>The numbers</h3>
              <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '.6rem 1rem', margin: 0 }}>
                {figures.map(([name, value]) => (<div key={name}><dt className="muted small-text">{name.replace(/([A-Z])/g, ' $1').toLowerCase()}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{value}</dd></div>))}
              </dl>
            </div>
          ) : null}
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Notes</h3>
          <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
          <button type="button" className="btn" onClick={postComment} disabled={!comment.trim()}>Add note</button>
          <ul style={{ listStyle: 'none', padding: 0, margin: '1rem 0 0', display: 'grid', gap: '.6rem' }}>
            {history.map((entry) => (<li key={entry.id}><div className="small-text muted">{entry.authorName} · {formatDateTime(entry.createdAt)}</div><div>{entry.body}</div></li>))}
            {!history.length ? <li className="muted">No notes yet.</li> : null}
          </ul>
        </div>
      </div>
      {dialog === 'action' ? <ConvertActionPanel insight={detail} onClose={() => setDialog(null)} onDone={load} /> : null}
      {dialog === 'risk' ? <AcceptRiskPanel insight={detail} onClose={() => setDialog(null)} onDone={load} /> : null}
      {dialog === 'dismiss' ? <DismissPanel insight={detail} onClose={() => setDialog(null)} onDone={(updated) => { setDetail(updated); load(); }} /> : null}
    </>
  );
}

export default function InsightDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
