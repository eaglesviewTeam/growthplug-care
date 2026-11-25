'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Eye, Scale } from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';
import { CareHero } from '../../../components/overview/CareHero';
import { OverviewSummary } from '../../../components/overview/OverviewSummary';
import { StatGroupCard } from '../../../components/overview/StatGroupCard';
import styles from '../../../components/overview/Overview.module.css';
import { buildStatGroups } from '../../../components/overview/overviewStats';
import { StatusBreakdown, UpcomingReviews } from '../../../components/overview/OverviewParts';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useAuthStore } from '../../../store/auth.store';
import { useCareHomeStore } from '../../../store/care-home.store';

const GROUP_TONES: Record<string, 'quality' | 'safety' | 'operations' | 'admin'> = {
  'Compliance & Quality': 'quality',
  'Safety & Risk': 'safety',
  'Operations & Workforce': 'operations',
  'Administration & Management': 'admin',
};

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

  const groups = buildStatGroups(data);

  return (
    <>
      <CareHero
        title={greeting() + ', ' + firstName + ' 👋'}
        subtitle="Here's what's happening with your care home today."
        actions={
          <div className={styles.heroActions}>
            {data.scope.careHomeCount > 1 ? <Link href="/overview/group/" className="btn primary"><Scale aria-hidden="true" size={18} /> Compare my homes <ArrowRight aria-hidden="true" size={16} /></Link> : null}
            <Link href="/care/" className="btn"><Eye aria-hidden="true" size={18} /> Care in view</Link>
          </div>
        }
      />
      <OverviewSummary compliance={compliance} audits={data.audits} />
      <div className={styles.groups}>
        {groups.map((group) => <StatGroupCard key={group.title} group={group} tone={GROUP_TONES[group.title] ?? 'quality'} />)}
      </div>
      <div className={styles.bottom}>
        <UpcomingReviews items={data.upcomingReviews} />
        <StatusBreakdown compliance={compliance} />
      </div>
    </>
  );
}
