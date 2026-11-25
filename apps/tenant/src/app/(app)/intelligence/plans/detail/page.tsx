'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ImprovementPlanContent, ImprovementPlanDetail } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, StatusFrom, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import { AiNotice } from '../../../../../components/intelligence/AiNotice';
import { PlanContentEditor, PlanContentView } from '../../../../../components/intelligence/PlanContentEditor';
import { PLAN_TONES } from '../../../../../constants/intelligence';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { useCareHomeStore } from '../../../../../store/care-home.store';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const homes = useCareHomeStore((state) => state.homes);
  const [detail, setDetail] = useState<ImprovementPlanDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<ImprovementPlanContent | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [actionHome, setActionHome] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.intelligence.plans.get(id).then(setDetail).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);

  async function run(action: () => Promise<ImprovementPlanDetail>, done: string) {
    setBusy(true);
    try {
      setDetail(await action());
      toast(done);
      setEditing(false);
      setSelected([]);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/intelligence/plans/">Back to improvement plans</Link></p></div>;
  if (!detail) return <div className="card empty">Loading…</div>;

  const { permissions } = detail;
  const startEditing = () => { setTitle(detail.title); setContent(structuredClone(detail.content)); setEditing(true); };
  const needsHome = !detail.careHomeId;

  return (
    <>
      <PageHeader
        title={detail.title}
        subtitle={`${detail.reference} · ${detail.careHomeName ?? 'Whole group'}${detail.createdByName ? ` · drafted by ${detail.createdByName}` : ''}`}
        actions={<><Link href="/intelligence/plans/" className="btn">Back</Link>{permissions.canEdit && !editing ? <button type="button" className="btn" onClick={startEditing}>Edit</button> : null}</>}
      />
      <div className="row" style={{ gap: '.75rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
        <StatusFrom map={PLAN_TONES} value={detail.status} />
        {detail.approvedByName ? <span className="cell-sub">Approved by {detail.approvedByName}{detail.approvedAt ? `, ${formatDate(detail.approvedAt)}` : ''}</span> : null}
        {detail.actionsTotal ? <span className="cell-sub">{detail.actionsClosed} of {detail.actionsTotal} actions closed</span> : null}
        {permissions.canApprove ? <button type="button" className="btn small primary" disabled={busy} onClick={() => run(() => services.intelligence.plans.approve(id), 'Plan approved.')}>Approve this plan</button> : null}
        {detail.status === 'DRAFT' && !permissions.canApprove && permissions.canEdit ? <span className="cell-sub">Someone else needs to approve a plan you drafted.</span> : null}
        {detail.status === 'APPROVED' && permissions.canEdit ? <button type="button" className="btn small" disabled={busy} onClick={() => run(() => services.intelligence.plans.start(id), 'Plan started.')}>Start the plan</button> : null}
        {detail.status === 'IN_PROGRESS' && permissions.canEdit ? <button type="button" className="btn small" disabled={busy} onClick={() => run(() => services.intelligence.plans.complete(id), 'Plan completed.')}>Mark as completed</button> : null}
        {permissions.canEdit && detail.status !== 'COMPLETED' ? <button type="button" className="btn small danger" disabled={busy} onClick={() => run(() => services.intelligence.plans.cancel(id), 'Plan cancelled.')}>Cancel the plan</button> : null}
      </div>
      {detail.isGenerated ? <AiNotice templateMode={detail.provider === 'template'} /> : null}
      {detail.scope ? <p className="cell-sub">Built from: {detail.scope}</p> : null}

      <div className="card">
        {editing && content ? (
          <>
            <TextField label="Title" value={title} onChange={setTitle} maxLength={160} />
            <PlanContentEditor content={content} onChange={setContent} />
            <div className="row" style={{ gap: '.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
              <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.intelligence.plans.update(id, { title: title.trim(), content }), 'Plan saved.')}>Save changes</button>
            </div>
          </>
        ) : (
          <PlanContentView content={detail.content} selectable={permissions.canCreateActions} selected={selected} onToggle={(index) => setSelected((current) => (current.includes(index) ? current.filter((value) => value !== index) : [...current, index]))} />
        )}
      </div>

      {permissions.canCreateActions && !editing ? (
        <div className="card" style={{ marginTop: '1rem' }}>
          <h2 style={{ marginTop: 0 }}>Raise corrective actions</h2>
          <p className="cell-sub">Tick the steps above, then raise an action for each. Nothing is created until you press the button.</p>
          {needsHome ? <SelectField label="Care home for the actions" value={actionHome} onChange={setActionHome} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} /> : null}
          <button type="button" className="btn primary" disabled={busy || !selected.length || (needsHome && !actionHome)} onClick={() => run(() => services.intelligence.plans.createActions(id, { stepIndexes: selected, ...(needsHome ? { careHomeId: actionHome } : {}) }), 'Actions raised.')}>Raise actions for {selected.length} step{selected.length === 1 ? '' : 's'}</button>
        </div>
      ) : null}
    </>
  );
}

export default function PlanDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
