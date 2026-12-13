'use client';

import { useEffect, useState } from 'react';
import type { HousekeepingStats } from '@growthplug-care/shared-types';
import { KpiCard } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

/** The five numbers at the top of the housekeeping pages. Each one opens the list it counts. */
export function HousekeepingStatsTiles() {
  const [stats, setStats] = useState<HousekeepingStats | null>(null);
  useEffect(() => {
    services.housekeeping.stats().then(setStats).catch(() => undefined);
  }, []);
  if (!stats) return <div className="skeleton" style={{ height: 88, marginBottom: '1rem' }} aria-busy="true" />;
  return (
    <div className="grid kpis compact" style={{ marginBottom: '1rem' }}>
      <KpiCard label="Checks due today" value={stats.checksDueToday} tone={stats.checksDueToday ? 'b' : 'g'} href="/housekeeping/?view=today" />
      <KpiCard label="Overdue checks" value={stats.checksOverdue} tone={stats.checksOverdue ? 'r' : 'g'} href="/housekeeping/?view=OVERDUE" />
      <KpiCard label="Failed this month" value={stats.failedThisMonth} tone={stats.failedThisMonth ? 'a' : 'g'} href="/housekeeping/?view=FAILED" />
      <KpiCard label="Active outbreaks" value={stats.activeOutbreaks} tone={stats.activeOutbreaks ? 'r' : 'g'} href="/housekeeping/outbreaks/?active=true" />
      <KpiCard label="IPC audits overdue" value={stats.ipcAuditsOverdue} tone={stats.ipcAuditsOverdue ? 'a' : 'g'} href="/housekeeping/ipc-audits/?overdue=true" />
    </div>
  );
}
