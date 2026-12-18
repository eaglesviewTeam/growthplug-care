'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { ContinuityOverview } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader, formatDate } from '@growthplug-care/shared-ui';
import { CheckFormPanel } from '../../../components/continuity/CheckFormPanel';
import { ChecksTab } from '../../../components/continuity/ChecksTab';
import { PlanFormPanel } from '../../../components/continuity/PlanFormPanel';
import { MissedDrillsTab } from '../../../components/continuity/MissedDrillsTab';
import { PlansTab } from '../../../components/continuity/PlansTab';
import type { ContinuityTab } from '../../../interfaces/continuity.interface';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';
import { useCareHomeStore } from '../../../store/care-home.store';

function ContinuityView() {
  const router = useRouter();
  const params = useSearchParams();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const homes = useCareHomeStore((state) => state.homes);
  const canCreate = usePermission('continuity:create');
  const [tab, setTab] = useState<ContinuityTab>(params.get('tab') === 'checks' ? 'checks' : params.get('tab') === 'missed' ? 'missed' : 'plans');
  const [overview, setOverview] = useState<ContinuityOverview | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [writing, setWriting] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const emergencyHomeId = careHomeId || (homes.length === 1 ? homes[0].id : '');

  useEffect(() => {
    services.continuity.overview(careHomeId || undefined).then(setOverview).catch(() => setOverview(null));
  }, [careHomeId, reloadKey]);

  const refresh = () => setReloadKey((value) => value + 1);

  return (
    <>
      <PageHeader
        title="Business continuity"
        subtitle="Plans for when things go wrong, and the drills and tests that prove they work."
        actions={
          <>
            <Link href={emergencyHomeId ? `/continuity/emergency/?careHomeId=${emergencyHomeId}` : '/continuity/emergency/'} className="btn">Emergency view</Link>
            {canCreate ? <button type="button" className="btn" onClick={() => setSettingUp(true)}>＋ Set up a check</button> : null}
            {canCreate ? <button type="button" className="btn primary" onClick={() => setWriting(true)}>＋ Write a plan</button> : null}
          </>
        }
      />
      {overview ? (
        <div className="grid kpis">
          <KpiCard label="Live plans" value={overview.activePlans} detail={`${overview.reviewsDue} due for review`} />
          <KpiCard label="Checks overdue" value={overview.checksOverdue} tone={overview.checksOverdue ? 'r' : 'g'} detail={`${overview.checksDueSoon} due in the next week`} onClick={() => setTab('checks')} />
          <KpiCard label="Plans never tested" value={overview.plansNeverTested} tone={overview.plansNeverTested ? 'a' : 'g'} detail="a plan only helps if it works" />
          <KpiCard label="Last drill" value={overview.lastDrillAt ? formatDate(overview.lastDrillAt) : 'Never'} tone={overview.lastDrillAt ? (overview.lastDrillOutcome === 'FAIL' ? 'r' : 'g') : 'a'} detail={overview.lastDrillOutcome === 'FAIL' ? 'it did not go well' : 'fire or evacuation'} />
        </div>
      ) : null}
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'plans'} className={tab === 'plans' ? 'on' : ''} onClick={() => setTab('plans')}>Plans</button>
        <button type="button" role="tab" aria-selected={tab === 'checks'} className={tab === 'checks' ? 'on' : ''} onClick={() => setTab('checks')}>Drills and checks</button>
        <button type="button" role="tab" aria-selected={tab === 'missed'} className={tab === 'missed' ? 'on' : ''} onClick={() => setTab('missed')}>Missed the last drill</button>
      </div>
      {tab === 'plans' ? <PlansTab reloadKey={reloadKey} /> : tab === 'missed' ? <MissedDrillsTab reloadKey={reloadKey} /> : <ChecksTab reloadKey={reloadKey} onChanged={refresh} />}
      {writing ? <PlanFormPanel onClose={() => setWriting(false)} onSaved={(plan) => router.push(`/continuity/detail/?id=${plan.id}`)} /> : null}
      {settingUp ? <CheckFormPanel onClose={() => setSettingUp(false)} onSaved={() => { setTab('checks'); refresh(); }} /> : null}
    </>
  );
}

export default function ContinuityPage() {
  return (
    <Suspense fallback={null}>
      <ContinuityView />
    </Suspense>
  );
}
