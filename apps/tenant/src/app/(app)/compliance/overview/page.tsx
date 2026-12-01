'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { ComplianceScore, CqcPerformanceResult, DashboardOverview } from '@growthplug-care/shared-types';
import { PageHeader } from '@growthplug-care/shared-ui';
import { CqcPerformanceCard } from '../../../../components/compliance/CqcPerformanceCard';
import { GeneralComplianceMetrics } from '../../../../components/compliance/GeneralComplianceMetrics';
import { buildStatGroups } from '../../../../components/overview/overviewStats';
import { COMPLIANCE_METRIC_PURPOSE } from '../../../../constants/compliance-metrics';
import type { ComplianceMetric } from '../../../../interfaces/cqc.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** Governance panels that belong beside compliance. The compliance numbers themselves are shown above, once. */
const GOVERNANCE_GROUP_TITLES = ['Compliance & Quality', 'Safety & Risk'];

export default function ComplianceOverviewPage() {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const canCreate = usePermission('compliance:create');
  const [score, setScore] = useState<ComplianceScore | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [cqc, setCqc] = useState<CqcPerformanceResult | null>(null);
  const [cqcLoaded, setCqcLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const filters = { careHomeId: careHomeId || undefined };
    services.compliance.score(filters).then(setScore).catch(() => { setScore(null); setFailed(true); });
    // The wider governance picture needs the dashboard permission, so a refusal just hides that panel.
    services.dashboard.overview(filters).then(setOverview).catch(() => setOverview(null));
    setCqcLoaded(false);
    services.cqc.performance(filters).then(setCqc).catch(() => setCqc(null)).finally(() => setCqcLoaded(true));
  }, [careHomeId]);

  const metrics = useMemo<ComplianceMetric[]>(() => {
    if (!score) return [];
    const home = careHomeId ? '&careHomeId=' + careHomeId : '';
    const register = (query: string) => `/compliance/?${query}${home}`;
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

  const governance = overview
    ? buildStatGroups(overview)
        .filter((group) => GOVERNANCE_GROUP_TITLES.includes(group.title))
        .map((group) => ({ ...group, stats: group.stats.filter((stat) => !stat.href.startsWith('/compliance/')) }))
        .filter((group) => group.stats.length > 0)
    : [];

  return (
    <>
      <PageHeader
        title="Compliance Overview"
        subtitle="Governance and regulatory performance in one place. General compliance and the indicative CQC rating are separate measures."
        actions={canCreate ? <Link href="/compliance/new/" className="btn primary">＋ Add requirement</Link> : null}
      />
      {failed ? <div className="alert r" role="alert">The compliance position could not be loaded. Try again shortly.</div> : null}

      <h2 className="section-title">General compliance</h2>
      {score ? <GeneralComplianceMetrics score={score.score} applicable={score.applicable} metrics={metrics} /> : failed ? null : <div className="skeleton" style={{ height: 120 }} />}

      <div className="stack" style={{ marginTop: '1.4rem' }}>
        <CqcPerformanceCard performance={cqc} loading={!cqcLoaded} />

        {governance.length > 0 ? (
          <section aria-labelledby="governance-title">
            <h2 id="governance-title" className="section-title">Wider governance</h2>
            <div className="grid auto">
              {governance.map((group) => (
                <div className="card" key={group.title}>
                  <div className="row between"><h3>{group.title}</h3><Link href={group.viewAll}>View all</Link></div>
                  <ul className="governance-list">
                    {group.stats.map((stat) => (
                      <li key={stat.label}>
                        <Link href={stat.href}><span>{stat.label}</span><strong className={stat.tone ? 'tone-' + stat.tone : undefined}>{stat.value}</strong></Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
