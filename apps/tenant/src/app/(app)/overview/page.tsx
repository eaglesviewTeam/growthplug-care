'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Eye, Scale } from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { formatDateTime, toast } from '@growthplug-care/shared-ui';
import { CareHero } from '../../../components/overview/CareHero';
import { OverviewSummary } from '../../../components/overview/OverviewSummary';
import { OverviewMetricCard } from '../../../components/overview/OverviewMetricCard';
import styles from '../../../components/overview/Overview.module.css';
import { buildStatGroups } from '../../../components/overview/overviewStats';
import { StatusBreakdown, UpcomingReviews } from '../../../components/overview/OverviewParts';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useAuthStore } from '../../../store/auth.store';
import { useCareHomeStore } from '../../../store/care-home.store';

const METRIC_ORDER = [
  'Overdue audits', 'Overdue actions', 'Actions to verify', 'Audits to review', 'Open incidents', 'Open safeguarding',
  'Critical risks', 'High risks', 'Open complaints', 'Policies acknowledged', 'Training in date', 'Occupancy',
  'Care reviews overdue', 'Open work orders', 'Cleaning checks overdue', 'Special diets', 'Purchases to approve', 'Preparedness checks overdue',
  'Vehicle compliance issues', 'Contracts expiring', 'New insights', 'My tasks',
];

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export default function OverviewPage() {
  const profile = useAuthStore((state) => state.profile);
  const { careHomeId, loaded } = useCareHomeStore();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!loaded) return;
    setLoading(true);
    services.dashboard
      .overview({ careHomeId: careHomeId || undefined })
      .then(setData)
      .catch((error) => toast(messageOf(error), 'error'))
      .finally(() => setLoading(false));
  }, [careHomeId, loaded]);

  const firstName = profile?.displayName.split(' ')[0] ?? '';
  if (loading && !data) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 90 }} /><div className="skeleton" style={{ height: 160 }} /></div>;
  if (!data) return <div className="empty">The overview could not be loaded.</div>;

  const { compliance, tasks } = data;

  if (!compliance) {
    return (
      <>
        <CareHero title={greeting() + ', ' + firstName} subtitle="Here is what needs your attention today." />
        <div className="tiles">
          <Link href="/my-tasks/" className="tile"><span className="big">{tasks.open}</span>My tasks<small>{tasks.overdue ? tasks.overdue + ' running late' : 'Nothing running late'}</small></Link>
          <Link href="/notifications/" className="tile"><span className="big">🔔</span>Notifications<small>Messages for you</small></Link>
        </div>
      </>
    );
  }

  const stats = buildStatGroups(data).flatMap((group) => group.stats).sort((left, right) => {
    const leftIndex = METRIC_ORDER.indexOf(left.label);
    const rightIndex = METRIC_ORDER.indexOf(right.label);
    return (leftIndex < 0 ? METRIC_ORDER.length : leftIndex) - (rightIndex < 0 ? METRIC_ORDER.length : rightIndex);
  });

  return (
    <>
      <CareHero
        title={greeting() + ', ' + firstName + ' 👋'}
        subtitle={data.scope.label + ' · Updated ' + formatDateTime(data.generatedAt)}
        actions={
          <div className={styles.heroActions}>
            {data.scope.careHomeCount > 1 ? <Link href="/overview/group/" className="btn primary"><Scale aria-hidden="true" size={18} /> Compare my homes <ArrowRight aria-hidden="true" size={16} /></Link> : null}
            <Link href="/care/" className="btn"><Eye aria-hidden="true" size={18} /> Care in view</Link>
          </div>
        }
      />
      <OverviewSummary compliance={compliance} audits={data.audits} />
      <div className={styles.metricGrid}>
        {stats.map((stat) => <OverviewMetricCard key={stat.label} stat={stat} />)}
      </div>
      <div className={styles.bottom}>
        <UpcomingReviews items={data.upcomingReviews} />
        <StatusBreakdown compliance={compliance} />
      </div>
    </>
  );
}
