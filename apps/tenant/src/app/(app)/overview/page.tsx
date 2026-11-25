'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { KpiCard, ScoreRing, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { CareHero } from '../../../components/overview/CareHero';
import { HomeComparison, RecentActivity, StatusBreakdown, UpcomingReviews } from '../../../components/overview/OverviewParts';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useAuthStore } from '../../../store/auth.store';
import { useCareHomeStore } from '../../../store/care-home.store';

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

  // Staff and anyone without compliance access get a calm, task-first page.
  if (!compliance) {
    return (
      <>
        <CareHero title={`${greeting()}, ${firstName}`} subtitle="Here is what needs your attention today." />
        <div className="tiles">
          <Link href="/my-tasks/" className="tile"><span className="big">{tasks.open}</span>My tasks<small>{tasks.overdue ? `${tasks.overdue} running late` : 'Nothing running late'}</small></Link>
          <Link href="/notifications/" className="tile"><span className="big">🔔</span>Notifications<small>Messages for you</small></Link>
        </div>
      </>
    );
  }

  const needsAttention = compliance.breakdown.PARTIALLY_COMPLIANT + compliance.breakdown.NON_COMPLIANT;
  return (
    <>
      <CareHero title={`${greeting()}, ${firstName}`} subtitle={`${data.scope.label} · updated ${formatDateTime(data.generatedAt)}`} />
      <div className="grid kpis">
        <div className="kpi score">
          <ScoreRing score={compliance.score} label="Compliance score" />
          <div><div className="label">Compliance score</div><div className="detail">{compliance.breakdown.COMPLIANT} of {compliance.applicable} requirements</div></div>
        </div>
        <KpiCard label="Needs attention" value={needsAttention} tone={needsAttention ? 'a' : 'g'} detail="partly or not compliant" href="/compliance/?status=NON_COMPLIANT" />
        <KpiCard label="Not assessed yet" value={compliance.breakdown.NOT_ASSESSED} tone={compliance.breakdown.NOT_ASSESSED ? 'a' : 'g'} detail="no review on record" href="/compliance/?status=NOT_ASSESSED" />
        <KpiCard label="Overdue reviews" value={compliance.overdueReviews} tone={compliance.overdueReviews ? 'r' : 'g'} detail="past their due date" href="/compliance/?overdue=true" />
        <KpiCard label="Waiting for approval" value={compliance.awaitingApproval} tone={compliance.awaitingApproval ? 'b' : undefined} detail="submitted reviews" href="/compliance/?awaitingApproval=true" />
        {data.audits ? <KpiCard label="Overdue audits" value={data.audits.overdue} tone={data.audits.overdue ? 'r' : 'g'} detail={`${data.audits.scheduled} scheduled`} href="/audits/?overdue=true" /> : null}
        {data.actions ? <KpiCard label="Overdue actions" value={data.actions.overdue} tone={data.actions.overdue ? 'r' : 'g'} detail={`${data.actions.open} open · ${data.actions.highPriority} high priority`} href="/actions/?overdue=true" /> : null}
        {data.actions ? <KpiCard label="Actions to verify" value={data.actions.awaitingVerification} tone={data.actions.awaitingVerification ? 'b' : undefined} detail={`${data.actions.dueToday} due today · ${data.actions.completed} completed`} href="/actions/?status=SUBMITTED" /> : null}
        {data.audits ? <KpiCard label="Audits to review" value={data.audits.awaitingReview} tone={data.audits.awaitingReview ? 'b' : undefined} detail={`${data.audits.failed} failed · ${data.audits.openFindings} findings`} href="/audits/?status=SUBMITTED" /> : null}
        {data.incidents ? <KpiCard label="Open incidents" value={data.incidents.open} tone={data.incidents.critical ? 'r' : data.incidents.awaitingTriage ? 'a' : 'g'} detail={`${data.incidents.awaitingTriage} to triage · ${data.incidents.critical} critical`} href="/incidents/" /> : null}
        {data.safeguarding ? <KpiCard label="Open safeguarding" value={data.safeguarding.open} tone={data.safeguarding.awaitingAssignment ? 'a' : 'g'} detail={`${data.safeguarding.awaitingAssignment} need a lead · ${data.safeguarding.referralsPending} referrals pending`} href="/safeguarding/" /> : null}
        {data.risks ? <KpiCard label="Open risks" value={data.risks.open} tone={data.risks.critical ? 'r' : data.risks.reviewsOverdue ? 'a' : 'g'} detail={`${data.risks.critical} critical · ${data.risks.reviewsOverdue} reviews overdue`} href="/risks/" /> : null}
        {data.complaints ? <KpiCard label="Open complaints" value={data.complaints.open} tone={data.complaints.overdue ? 'r' : data.complaints.dueSoon ? 'a' : 'g'} detail={`${data.complaints.overdue} overdue · ${data.complaints.dueSoon} due soon`} href="/complaints/" /> : null}
        <KpiCard label="My tasks" value={tasks.open} tone={tasks.overdue ? 'r' : undefined} detail={tasks.overdue ? `${tasks.overdue} overdue · ${tasks.dueToday} due today` : `${tasks.dueToday} due today`} href="/my-tasks/" />
      </div>
      <div className="grid two">
        <div className="stack">
          <UpcomingReviews items={data.upcomingReviews} />
          {data.homes.length > 1 ? <HomeComparison homes={data.homes} /> : null}
        </div>
        <div className="stack">
          <StatusBreakdown compliance={compliance} />
          <RecentActivity items={data.recentActivity} />
        </div>
      </div>
    </>
  );
}
