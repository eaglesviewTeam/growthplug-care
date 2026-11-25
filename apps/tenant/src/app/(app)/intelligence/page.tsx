'use client';

import { useEffect, useState } from 'react';
import type { IntelligenceStats } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader } from '@growthplug-care/shared-ui';
import { IntelligenceTabs } from '../../../components/intelligence/IntelligenceTabs';
import { services } from '../../../lib/api';
import { usePermission } from '../../../lib/usePermission';

/** A starting point: what is waiting, and links to each tool. */
export default function IntelligencePage() {
  const canView = usePermission('insight:view');
  const [stats, setStats] = useState<IntelligenceStats | null>(null);

  useEffect(() => {
    if (canView) services.intelligence.stats().then(setStats).catch(() => undefined);
  }, [canView]);

  if (!canView) return <div className="card empty"><strong>You do not have permission to see intelligence and automation.</strong></div>;

  return (
    <>
      <PageHeader title="Intelligence and automation" subtitle="Suggestions that save time. A person always decides: nothing here approves, closes or changes a record by itself." />
      <IntelligenceTabs />
      <div className="grid kpis">
        <KpiCard label="Evidence suggestions" value={stats?.evidenceSuggestions ?? 0} detail="waiting for review" tone={stats?.evidenceSuggestions ? 'b' : undefined} href="/intelligence/evidence/" />
        <KpiCard label="New regulatory updates" value={stats?.regulatoryUpdatesNew ?? 0} detail="not yet reviewed" tone={stats?.regulatoryUpdatesNew ? 'a' : undefined} href="/intelligence/regulatory/" />
        <KpiCard label="Plans in progress" value={stats?.plansInProgress ?? 0} detail="improvement plans" href="/intelligence/plans/" />
      </div>
    </>
  );
}
