'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { CareJourney } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { FillFormPanel } from '../../../../../components/care/journey/FillFormPanel';
import { RecentActivityCard } from '../../../../../components/care/journey/RecentActivityCard';
import { MedicalCards } from '../../../../../components/care/journey/MedicalCards';
import { RESPONSE_STATUS_TONES, STEP_STATE_TONES } from '../../../../../constants/care-journey';
import { services } from '../../../../../lib/api';
import { messageOf } from '../../../../../lib/validation';
import { PersonLabel } from '../../../../../components/PersonLabel';

function JourneyView() {
  const id = useSearchParams().get('id') ?? '';
  const [journey, setJourney] = useState<CareJourney | null>(null);
  const [error, setError] = useState('');
  const [filling, setFilling] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => {
    if (id) services.careJourney.get(id).then(setJourney).catch((failure) => setError(messageOf(failure)));
  }, [id]);
  useEffect(load, [load]);

  if (!journey) return error ? <div className="alert r" role="alert">{error}</div> : <div className="card empty">Loading…</div>;
  const { resident, permissions } = journey;

  async function toggle(key: string, applies: boolean) {
    try {
      setJourney(await services.careJourney.setApplies(resident.id, key, applies));
    } catch (failure) {
      toast(messageOf(failure));
    }
  }

  return (
    <>
      <PageHeader title={`Care journey: ${resident.name}`} subtitle={`${resident.reference} · ${resident.careHomeName}`} actions={<Link className="btn" href={`/care/residents/detail/?id=${resident.id}`}>Care record</Link>} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {permissions.canManage ? <div className="row"><button type="button" className="btn small" aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show only forms that apply' : 'Choose which forms apply'}</button></div> : null}
      <ol className="stack" style={{ listStyle: 'none', padding: 0 }}>
        {journey.steps.map((step, index) => {
          const forms = journey.forms.filter((form) => form.stages.includes(step.key as never) && (showAll || form.applies));
          return (
            <li key={step.key} className="card">
              <div className="row between"><h3 style={{ margin: 0 }}>{index + 1}. {step.label}</h3><StatusFrom map={STEP_STATE_TONES} value={step.state} /></div>
              <p className="muted small-text">{step.detail}</p>
              {step.key === 'CARE_PLAN' || step.key === 'DAILY_CARE' ? <Link className="btn small" href={`/care/residents/detail/?id=${resident.id}`}>Open care plans</Link> : null}
              {forms.length ? (
                <ul className="timeline">
                  {forms.map((form) => (
                    <li key={form.key} className="row between">
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div className="cell-title">{form.name}</div>
                        <div className="cell-sub">{form.categoryName}{form.latest ? <> · <PersonLabel userId={form.latest.submittedById} name={form.latest.submittedByName} />, {formatDate(form.latest.submittedAt)}</> : ''}{form.applies ? '' : ' · not needed for this resident'}</div>
                      </div>
                      <div className="row">
                        {form.latest ? <><StatusFrom map={RESPONSE_STATUS_TONES} value={form.latest.status} /><Link className="btn small" href={`/care/responses/?id=${form.latest.id}`}>View</Link></> : null}
                        {form.applies && permissions.canRecord ? <button type="button" className="btn small primary" onClick={() => setFilling(form.key)}>{form.latest ? 'Update' : 'Fill in'}</button> : null}
                        {showAll ? <button type="button" className="btn small" onClick={() => toggle(form.key, !form.applies)}>{form.applies ? 'Not needed' : 'Needed'}</button> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ol>
      <MedicalCards journey={journey} onChange={setJourney} />
      <RecentActivityCard residentId={resident.id} />
      {filling ? <FillFormPanel residentId={resident.id} residentName={resident.name} formKey={filling} onClose={() => setFilling(null)} onSaved={load} /> : null}
    </>
  );
}

export default function CareJourneyPage() {
  return (
    <Suspense fallback={null}>
      <JourneyView />
    </Suspense>
  );
}
