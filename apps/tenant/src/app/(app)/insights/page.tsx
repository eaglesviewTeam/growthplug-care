'use client';

import { Suspense, useEffect, useState } from 'react';
import type { InsightStats, InsightSummary } from '@growthplug-care/shared-types';
import { KpiCard, ListToolbar, PageHeader, Paginator, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { InsightCard } from '../../../components/insights/InsightCard';
import { InsightTabs } from '../../../components/insights/InsightTabs';
import { INSIGHT_DISCLAIMER, INSIGHT_KIND_OPTIONS, INSIGHT_SEVERITY_OPTIONS, INSIGHT_STATUS_OPTIONS } from '../../../constants/insights';
import { services } from '../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../lib/usePermission';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

function InsightsView() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('insight:view');
  const canGenerate = useOrganisationPermission('insight:configure');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', kind: '', severity: '', status: '', careHomeId: careHomeContext });
  const [stats, setStats] = useState<InsightStats | null>(null);
  const [generating, setGenerating] = useState(false);
  const list = usePaginatedList<InsightSummary>((query) => services.insights.list(query), filters);

  useEffect(() => {
    if (canView) services.insights.stats().then(setStats).catch(() => undefined);
  }, [canView, list.rows]);

  async function generate() {
    setGenerating(true);
    try {
      const result = await services.insights.generate();
      toast(`${result.created} new, ${result.updated} updated, ${result.resolved} no longer apply.`);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Insights"
        subtitle="Things worth a look: work that may slip, patterns that may be a risk, audits to schedule and ways to work better."
        actions={canGenerate ? <button type="button" className="btn" onClick={generate} disabled={generating}>{generating ? 'Working it out…' : 'Refresh insights'}</button> : undefined}
      />
      <InsightTabs />
      <div className="alert b" role="note"><span>{INSIGHT_DISCLAIMER}</span></div>
      {stats ? (
        <div className="grid kpis compact">
          <KpiCard label="New" value={stats.newInsights} tone={stats.newInsights ? 'b' : 'g'} detail="not looked at yet" />
          <KpiCard label="Critical" value={stats.critical} tone={stats.critical ? 'r' : 'g'} detail="open and critical" onClick={() => setFilters({ ...filters, severity: 'CRITICAL', status: '' })} />
          <KpiCard label="High" value={stats.high} tone={stats.high ? 'a' : 'g'} detail="open and high" onClick={() => setFilters({ ...filters, severity: 'HIGH', status: '' })} />
          <KpiCard label="Likely to slip" value={stats.predictedNonCompliance} detail="work that may be missed" onClick={() => setFilters({ ...filters, kind: 'PREDICTED_NON_COMPLIANCE', severity: '', status: '' })} />
          <KpiCard label="Possible risks" value={stats.riskSignals} detail="patterns across your records" onClick={() => setFilters({ ...filters, kind: 'RISK_SIGNAL', severity: '', status: '' })} />
        </div>
      ) : null}
      {canView ? (
        <div className="card flush">
          <ListToolbar
            values={filters}
            onChange={setFilters}
            searchPlaceholder="Search insights…"
            filters={[
              { key: 'kind', label: 'kinds', options: INSIGHT_KIND_OPTIONS },
              { key: 'severity', label: 'severities', options: INSIGHT_SEVERITY_OPTIONS },
              { key: 'status', label: 'open insights', options: INSIGHT_STATUS_OPTIONS },
            ]}
          />
        </div>
      ) : null}
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      <div className="stack" style={{ marginTop: '1rem' }} aria-busy={list.loading}>
        {list.loading && !list.rows.length ? <div className="skeleton" style={{ height: 120 }} /> : null}
        {!list.loading && !list.rows.length ? <div className="card empty"><strong>Nothing needs a look right now</strong><p>New insights appear here when the system notices something in your records.</p></div> : null}
        {list.rows.map((insight) => <InsightCard key={insight.id} insight={insight} />)}
      </div>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </>
  );
}

export default function InsightsPage() {
  return (
    <Suspense fallback={null}>
      <InsightsView />
    </Suspense>
  );
}
