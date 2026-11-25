'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { RegulatoryUpdateDetail } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, StatusFrom, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { AiNotice } from '../../../../../components/intelligence/AiNotice';
import { RegulatoryFormPanel } from '../../../../../components/intelligence/RegulatoryFormPanel';
import { REGULATORY_MOVES, REGULATORY_TONES, confidenceLabel } from '../../../../../constants/intelligence';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const canEdit = usePermission('insight:edit');
  const canRaise = usePermission('correctiveAction:create');
  const [detail, setDetail] = useState<RegulatoryUpdateDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.intelligence.regulatory.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done);
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/intelligence/regulatory/">Back to regulatory updates</Link></p></div>;
  if (!detail) return <div className="card empty">Loading…</div>;

  const toggle = (requirementId: string) => setChosen((current) => (current.includes(requirementId) ? current.filter((value) => value !== requirementId) : [...current, requirementId]));
  const aiWritten = !!detail.analysisProvider && detail.analysisProvider !== 'rules';

  return (
    <>
      <PageHeader
        title={detail.title}
        subtitle={`${detail.source}${detail.effectiveDate ? ` · takes effect ${formatDate(detail.effectiveDate)}` : ''}`}
        actions={<><Link href="/intelligence/regulatory/" className="btn">Back</Link>{canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button> : null}</>}
      />
      <div className="row" style={{ gap: '.75rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
        <StatusFrom map={REGULATORY_TONES} value={detail.status} />
        {detail.reviewedByName ? <span className="cell-sub">Reviewed by {detail.reviewedByName}{detail.reviewedAt ? `, ${formatDateTime(detail.reviewedAt)}` : ''}</span> : null}
        {canEdit ? REGULATORY_MOVES[detail.status]?.map((move) => (
          <button key={move.to} type="button" className={`btn small${move.danger ? ' danger' : ''}`} disabled={busy} onClick={() => run(() => services.intelligence.regulatory.setStatus(id, move.to), 'Status updated.')}>{move.label}</button>
        )) : null}
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>What changed</h2>
        <p>{detail.summary}</p>
        {detail.sourceUrl ? <p><a href={detail.sourceUrl} target="_blank" rel="noopener noreferrer">Read the original</a></p> : null}
        {detail.body ? <details><summary>Full text</summary><p style={{ whiteSpace: 'pre-wrap' }}>{detail.body}</p></details> : null}
      </div>
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
          <h2 style={{ margin: 0 }}>Requirements that may be affected</h2>
          {canEdit ? <button type="button" className="btn" disabled={busy} onClick={() => run(() => services.intelligence.regulatory.analyse(id), 'Impact worked out.')}>{detail.analysisProvider ? 'Analyse again' : 'Work out the impact'}</button> : null}
        </div>
        {detail.analysisProvider ? <AiNotice templateMode={!aiWritten} /> : null}
        {detail.impactSummary ? <p>{detail.impactSummary}</p> : <p className="muted">Not analysed yet.</p>}
        {detail.affectedRequirements.length ? (
          <ul className="timeline">
            {detail.affectedRequirements.map((requirement) => (
              <li key={requirement.id}>
                <div className="row between" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
                  <div>
                    <strong>{requirement.reference}: {requirement.title}</strong>
                    <div className="cell-sub">{requirement.categoryName} · assigned to {requirement.assignmentCount} care home{requirement.assignmentCount === 1 ? '' : 's'} · match {confidenceLabel(requirement.score).toLowerCase()} ({Math.round(requirement.score * 100)}%){requirement.matchedTerms.length ? ` · words: ${requirement.matchedTerms.join(', ')}` : ''}</div>
                  </div>
                  {canRaise ? <CheckboxField label="Raise an action" checked={chosen.includes(requirement.id)} onChange={() => toggle(requirement.id)} /> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {canEdit && detail.affectedRequirements.length ? (
          <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
            <button type="button" className="btn" disabled={busy} onClick={() => run(async () => { const outcome = await services.intelligence.regulatory.createTasks(id); toast(`${outcome.created} review task${outcome.created === 1 ? '' : 's'} created.`); }, 'Owners have been told.')}>Create review tasks for the owners</button>
            {canRaise ? <button type="button" className="btn primary" disabled={busy || !chosen.length} onClick={() => run(async () => { const outcome = await services.intelligence.regulatory.raiseActions(id, chosen); setChosen([]); toast(`${outcome.created} action${outcome.created === 1 ? '' : 's'} raised.`); }, 'Done.')}>Raise actions for the ticked requirements</button> : null}
          </div>
        ) : null}
      </div>
      {editing ? <RegulatoryFormPanel existing={detail} onClose={() => setEditing(false)} onSaved={setDetail} /> : null}
    </>
  );
}

export default function RegulatoryDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
