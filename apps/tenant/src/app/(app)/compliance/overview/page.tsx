'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { ComplianceOverviewSummary, ComplianceScore, CqcOverview, DashboardOverview, LessonLearnedView } from '@growthplug-care/shared-types';
import { DataTable, ScoreRing, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { LatestMockRatingCard } from '../../../../components/compliance/LatestMockRatingCard';
import { GeneralComplianceMetrics } from '../../../../components/compliance/GeneralComplianceMetrics';
import { OverviewTile } from '../../../../components/compliance/OverviewTile';
import { CQC_RATING_TONES } from '../../../../constants/cqc';
import { ATTENTION_LINKS, ATTENTION_SOURCE_LABELS, ATTENTION_STATE_TONES, COMPLIANCE_METRIC_PURPOSE, OVERVIEW_TABS, type OverviewTab } from '../../../../constants/compliance-metrics';
import { LESSON_STATUS_TONES } from '../../../../constants/lessons';
import type { ComplianceMetric } from '../../../../interfaces/cqc.interface';
import { services } from '../../../../lib/api';
import { greeting } from '../../../../lib/greeting';
import { usePermission } from '../../../../lib/usePermission';
import { useAuthStore } from '../../../../store/auth.store';
import { useCareHomeStore } from '../../../../store/care-home.store';

const LESSONS_SHOWN = 5;

export default function ComplianceOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const profile = useAuthStore((state) => state.profile);
  const canScheduleAudit = usePermission('audit:create');
  const [score, setScore] = useState<ComplianceScore | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [summary, setSummary] = useState<ComplianceOverviewSummary | null>(null);
  const [lessons, setLessons] = useState<LessonLearnedView[]>([]);
  const [cqc, setCqc] = useState<CqcOverview | null>(null);
  const [cqcLoaded, setCqcLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<OverviewTab>('summary');

  useEffect(() => {
    setFailed(false);
    const filters = { careHomeId: careHomeId || undefined };
    services.compliance.score(filters).then(setScore).catch(() => { setScore(null); setFailed(true); });
    services.compliance.overviewSummary(filters).then(setSummary).catch(() => setSummary(null));
    // These need their own permissions, so a refusal just hides that part.
    services.dashboard.overview(filters).then(setOverview).catch(() => setOverview(null));
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
    services.lessons.list({ ...filters, startDate: monthStart, limit: LESSONS_SHOWN }).then((result) => setLessons(result.data)).catch(() => setLessons([]));
    setCqcLoaded(false);
    services.cqc.overview(filters).then(setCqc).catch(() => setCqc(null)).finally(() => setCqcLoaded(true));
  }, [careHomeId]);

  const metrics = useMemo<ComplianceMetric[]>(() => {
    if (!score) return [];
    const home = careHomeId ? '&careHomeId=' + careHomeId : '';
    const register = (query: string) => `/compliance/register/?${query}${home}`;
    const { breakdown } = score;
    const compliance = overview?.compliance;
    const list: ComplianceMetric[] = [
      { key: 'compliant', label: 'Compliant', value: breakdown.COMPLIANT, purpose: COMPLIANCE_METRIC_PURPOSE.compliant, tone: 'g', href: register('status=COMPLIANT') },
      { key: 'partly', label: 'Partly compliant', value: breakdown.PARTIALLY_COMPLIANT, purpose: COMPLIANCE_METRIC_PURPOSE.partlyCompliant, tone: 'a', href: register('status=PARTIALLY_COMPLIANT') },
      { key: 'not', label: 'Not compliant', value: breakdown.NON_COMPLIANT, purpose: COMPLIANCE_METRIC_PURPOSE.notCompliant, tone: breakdown.NON_COMPLIANT ? 'r' : 'g', href: register('status=NON_COMPLIANT') },
    ];
    if (compliance) list.push({ key: 'awaiting', label: 'Awaiting approval', value: compliance.awaitingApproval, purpose: COMPLIANCE_METRIC_PURPOSE.awaitingApproval, tone: compliance.awaitingApproval ? 'b' : undefined, href: register('awaitingApproval=true') });
    list.push({ key: 'notAssessed', label: 'Not assessed', value: breakdown.NOT_ASSESSED, purpose: COMPLIANCE_METRIC_PURPOSE.notAssessed, tone: breakdown.NOT_ASSESSED ? 'a' : 'g', href: register('status=NOT_ASSESSED') });
    if (compliance) list.push({ key: 'overdue', label: 'Overdue reviews', value: compliance.overdueReviews, purpose: COMPLIANCE_METRIC_PURPOSE.overdueReviews, tone: compliance.overdueReviews ? 'r' : 'g', href: register('overdue=true') });
    return list;
  }, [score, overview, careHomeId]);

  const firstName = profile?.displayName.split(' ')[0] ?? '';
  const attentionCount = summary?.needsAttention.length ?? 0;
  const { inspections, audits, actions, feedback } = summary ?? { inspections: null, audits: null, actions: null, feedback: null };

  return (
    <>
      <section className="overview-hero" aria-labelledby="compliance-hero-title">
        {score ? <ScoreRing score={score.score} label="Requirements met" /> : null}
        <div className="grow">
          <h1 id="compliance-hero-title">{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
          <p>
            {score ? `${score.breakdown.COMPLIANT} of ${score.applicable} requirements met${careHomeId ? '' : ' across all homes'}.` : 'Your compliance at a glance.'}
            {summary ? ` ${attentionCount ? `${attentionCount} ${attentionCount === 1 ? 'item needs' : 'items need'} your attention.` : 'Nothing needs your attention right now.'}` : ''}
          </p>
        </div>
        <div className="row" style={{ gap: '.5rem', flexWrap: 'wrap' }}>
          {canScheduleAudit ? <Link href="/audits/" className="btn">Schedule an audit</Link> : null}
          <Link href="/actions/" className="btn primary">Open Action Center</Link>
        </div>
      </section>
      {failed ? <div className="alert r" role="alert">The compliance position could not be loaded. Try again shortly.</div> : null}

      <div className="seg" role="tablist" aria-label="Overview sections" style={{ marginBottom: '1rem' }}>
        {OVERVIEW_TABS.map((entry) => <button key={entry.value} type="button" role="tab" aria-selected={tab === entry.value} className={tab === entry.value ? 'on' : ''} onClick={() => setTab(entry.value)}>{entry.label}{entry.value === 'attention' && attentionCount ? ` (${attentionCount})` : ''}</button>)}
      </div>

      {tab === 'summary' ? <>
      <h2 className="section-title">General compliance</h2>
      {score ? <GeneralComplianceMetrics score={score.score} applicable={score.applicable} metrics={metrics} /> : failed ? null : <div className="skeleton" style={{ height: 120 }} />}
      <div className="stack" style={{ marginTop: '1.4rem', marginBottom: '1.4rem' }}>
        <LatestMockRatingCard approved={cqc?.latestApproved ?? null} loading={!cqcLoaded} showDetailsLink />
      </div>
      </> : null}

      {tab === 'summary' && summary ? (
        <div className="overview-tiles">
          {inspections ? <OverviewTile title="Inspections" value={inspections.mockThisQuarter} caption="mock inspections this quarter" href="/compliance/cqc/assessments/" stats={[
            { label: 'Latest CQC rating', value: inspections.latestOfficial ? CQC_RATING_TONES[inspections.latestOfficial.rating].label : 'None recorded' },
            { label: 'In progress', value: inspections.inProgress },
            { label: 'Waiting for approval', value: inspections.awaitingApproval },
          ]} /> : null}
          {audits ? <OverviewTile title="Audits" value={audits.outstanding} caption={`outstanding${audits.overdue ? `, ${audits.overdue} past due` : ''}`} href="/audits/" stats={[
            { label: 'Internal', value: audits.internal },
            { label: 'External', value: audits.external },
            { label: 'Past due', value: audits.overdue },
          ]} /> : null}
          {actions ? <OverviewTile title="Actions" value={actions.open} caption="open across all sources" href="/actions/" stats={[
            { label: 'Inspection', value: actions.inspection },
            { label: 'Audit', value: actions.audit },
            { label: 'Feedback', value: actions.feedback },
          ]} /> : null}
          {feedback ? <OverviewTile title="Feedback" value={feedback.openComplaints} caption="open complaints" href="/complaints/" stats={[
            { label: 'Compliments this month', value: feedback.complimentsThisMonth },
            { label: 'Open incidents', value: feedback.openIncidents },
          ]} /> : null}
        </div>
      ) : null}

      {tab === 'attention' ? <div className="grid auto" style={{ marginBottom: '1.4rem' }}>
        <section className="card flush" aria-labelledby="attention-title" style={{ alignSelf: 'start' }}>
          <div style={{ padding: '1rem 1.1rem 0' }}><h2 id="attention-title" style={{ margin: 0, fontSize: '1.05rem' }}>Needs attention</h2></div>
          <div style={{ maxHeight: '32rem', overflowY: 'auto' }}>
          <DataTable
            loading={!summary}
            rows={summary?.needsAttention ?? []}
            rowKey={(row) => `${row.source}-${row.id}`}
            emptyTitle="Nothing overdue or due this week"
            columns={[
              { key: 'item', header: 'Item', render: (row) => <><Link href={ATTENTION_LINKS[row.source](row.id)} className="cell-title">{row.title}</Link><div className="cell-sub">{row.reference}{row.careHomeName ? ` · ${row.careHomeName}` : ''}</div></> },
              { key: 'source', header: 'Source', render: (row) => ATTENTION_SOURCE_LABELS[row.source] },
              { key: 'due', header: 'Due', render: (row) => (row.dueDate ? formatDate(row.dueDate) : '—') },
              { key: 'state', header: 'Status', render: (row) => <StatusFrom map={ATTENTION_STATE_TONES} value={row.state} /> },
            ]}
          />
          </div>
        </section>
        <section className="card" aria-labelledby="lessons-title">
          <div className="row between"><h2 id="lessons-title" style={{ margin: 0, fontSize: '1.05rem' }}>Lessons learned this month</h2><Link href="/compliance/lessons/">View all</Link></div>
          {lessons.length ? (
            <ul className="plain-list" style={{ marginTop: '.7rem' }}>
              {lessons.map((lesson) => <li key={lesson.id} className="row between" style={{ gap: '.5rem' }}><Link href={`/compliance/lessons/?lessonId=${lesson.id}`} className="cell-title">{lesson.title}</Link><StatusFrom map={LESSON_STATUS_TONES} value={lesson.status} /></li>)}
            </ul>
          ) : <p className="muted">No lessons written this month yet.</p>}
          <p className="cell-sub" style={{ margin: 0 }}>Any action can become a lesson learned with “+ Lesson learned” in the Action Center.</p>
        </section>
      </div> : null}
    </>
  );
}
