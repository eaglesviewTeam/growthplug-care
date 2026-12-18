'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ASSESSMENT_TYPES, type AssessmentType, type CarePlanDetail, type ResidentCareSummary } from '@growthplug-care/shared-types';
import { PageHeader, StatusBadge, formatDate } from '@growthplug-care/shared-ui';
import { useRouter } from 'next/navigation';
import { CareBanner } from '../../../../../components/care/CareBanner';
import { CarePlanPanel } from '../../../../../components/care/CarePlanPanel';
import { ObservationChart } from '../../../../../components/care/ObservationChart';
import { RecordAssessmentPanel } from '../../../../../components/care/RecordAssessmentPanel';
import { RecordObservationsPanel } from '../../../../../components/care/RecordObservationsPanel';
import { AssessmentsCard, FlaggedCard, PlansCard } from '../../../../../components/care/ResidentCareSections';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';

type Panel = { kind: 'observation' } | { kind: 'assessment'; type?: AssessmentType } | { kind: 'plan'; domain?: string } | null;

function SummaryView() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  // A link from a to-do list names the assessment to start, such as ?record=PRE_ADMISSION.
  const requested = params.get('record') as AssessmentType | null;
  // Where to go when the saved assessment is closed. Only a path inside the app is followed.
  const returnTo = params.get('returnTo');
  const backTo = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null;
  const [savedHere, setSavedHere] = useState(false);
  const [summary, setSummary] = useState<ResidentCareSummary | null>(null);
  const [problem, setProblem] = useState('');
  const [panel, setPanel] = useState<Panel>(null);

  const load = useCallback(() => {
    if (!id) return;
    services.care.residentSummary(id).then(setSummary).catch((error) => setProblem(messageOf(error)));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (requested && (ASSESSMENT_TYPES as readonly string[]).includes(requested) && summary?.permissions.canRecord) setPanel((current) => current ?? { kind: 'assessment', type: requested });
  }, [requested, summary?.permissions.canRecord]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/care/">Back to care and clinical</Link></p></div>;
  if (!summary) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { resident, permissions } = summary;
  const reference = { id: resident.id, name: resident.name, reference: resident.reference };

  return (
    <>
      <PageHeader
        title={resident.name}
        subtitle={`${resident.reference} · ${resident.careHomeName}${resident.roomName ? ` · ${resident.roomName}` : ''}`}
        actions={
          <>
            <Link href="/care/" className="btn">Back</Link>
            <Link className="btn" href={`/care/residents/journey/?id=${resident.id}`}>Care journey</Link>
            {permissions.canRecord ? <button type="button" className="btn" onClick={() => setPanel({ kind: 'assessment' })}>Record an assessment</button> : null}
            {permissions.canRecord ? <button type="button" className="btn primary" onClick={() => setPanel({ kind: 'observation' })}>Record readings</button> : null}
          </>
        }
      />
      <CareBanner />
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="row">
          {resident.allergies.length ? <StatusBadge tone="r">Allergies: {resident.allergies.join(', ')}</StatusBadge> : <StatusBadge tone="n">No allergies recorded</StatusBadge>}
          {resident.lackOfCapacity ? <StatusBadge tone="a">Lacks capacity for some decisions</StatusBadge> : null}
          {resident.dolsInPlace ? <StatusBadge tone="a">DoLS in place{resident.dolsExpiry ? ` until ${formatDate(resident.dolsExpiry)}` : ''}</StatusBadge> : null}
          {resident.resuscitationStatus !== 'NOT_RECORDED' ? <StatusBadge tone="b">{resident.resuscitationStatus === 'DNACPR_IN_PLACE' ? 'DNACPR in place' : 'For resuscitation'}</StatusBadge> : null}
        </div>
        <div className="grid auto" style={{ gap: '1rem', marginTop: '1rem' }}>
          {resident.medicalConditions ? <div><div className="muted small-text">Health conditions</div>{resident.medicalConditions}</div> : null}
          {resident.mobility ? <div><div className="muted small-text">Mobility</div>{resident.mobility}</div> : null}
          {resident.communicationNeeds ? <div><div className="muted small-text">Communication</div>{resident.communicationNeeds}</div> : null}
          {resident.keyWorkerName ? <div><div className="muted small-text">Key worker</div>{resident.keyWorkerName}</div> : null}
        </div>
      </div>

      {summary.domainsNeedingPlan.length ? (
        <div className="alert a" role="status">
          <span>A high result points to {summary.domainsNeedingPlan.length === 1 ? 'a care plan that is' : 'care plans that are'} not in use: <strong>{summary.domainsNeedingPlan.join(', ')}</strong>.{' '}
            {permissions.canAuthorPlans ? <button type="button" className="btn small" onClick={() => setPanel({ kind: 'plan', domain: summary.domainsNeedingPlan[0] })}>Write a plan</button> : null}
          </span>
        </div>
      ) : null}

      <div className="grid two">
        <div className="stack">
          <PlansCard plans={summary.plans} canWrite={permissions.canAuthorPlans} onWrite={() => setPanel({ kind: 'plan' })} />
          <AssessmentsCard latest={summary.latestAssessments} history={summary.assessmentHistory} canRecord={permissions.canRecord} onRecord={() => setPanel({ kind: 'assessment' })} />
        </div>
        <div className="stack">
          <FlaggedCard flagged={summary.flagged} />
        </div>
      </div>

      <h2 style={{ marginTop: '1.5rem' }}>Readings in the last 14 days</h2>
      {!summary.observations.length ? <div className="card empty"><strong>No readings recorded in this time.</strong></div> : (
        <div className="grid auto">
          {summary.observations.map((series) => <ObservationChart key={series.key} series={series} />)}
        </div>
      )}

      {panel?.kind === 'observation' ? <RecordObservationsPanel resident={reference} onClose={() => setPanel(null)} onSaved={load} /> : null}
      {panel?.kind === 'assessment' ? <RecordAssessmentPanel resident={reference} defaultType={panel.type} onClose={() => { setPanel(null); if (backTo && savedHere) router.push(backTo); }} onSaved={() => { setSavedHere(true); load(); }} onWritePlan={(domain) => setPanel({ kind: 'plan', domain })} /> : null}
      {panel?.kind === 'plan' ? <CarePlanPanel resident={reference} defaultDomain={panel.domain} onClose={() => setPanel(null)} onSaved={(plan: CarePlanDetail) => router.push(`/care/plans/detail/?id=${plan.id}`)} /> : null}
    </>
  );
}

export default function ResidentCarePage() {
  return (
    <Suspense fallback={null}>
      <SummaryView />
    </Suspense>
  );
}
