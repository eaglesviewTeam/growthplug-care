'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import type { GroupDashboard, RegionView } from '@growthplug-care/shared-types';
import { SelectField, formatDateTime } from '@growthplug-care/shared-ui';
import { BarChart } from '../../../../components/overview/BarChart';
import { CareHero } from '../../../../components/overview/CareHero';
import { GroupComparisonTable } from '../../../../components/overview/GroupComparisonTable';
import { ImprovementProgress, OverdueAgeing, RecurringFailures } from '../../../../components/overview/GroupInsights';
import { LineChart } from '../../../../components/overview/LineChart';
import { MAXIMUM_TREND_REGIONS, PERIOD_PRESETS } from '../../../../constants/dashboard';
import type { ComparisonView } from '../../../../interfaces/dashboard.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

/** The first day of the month `months - 1` months ago, and today, as YYYY-MM-DD. */
function periodFor(months: number): { from: string; to: string } {
  const today = new Date();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (months - 1), 1));
  return { from: from.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10) };
}

export default function GroupDashboardPage() {
  const homes = useCareHomeStore((state) => state.homes);
  const canSeeRegions = usePermission('region:view');
  const [regions, setRegions] = useState<RegionView[]>([]);
  const [regionId, setRegionId] = useState('');
  const [careHomeId, setCareHomeId] = useState('');
  const [months, setMonths] = useState('6');
  const [view, setView] = useState<ComparisonView>('homes');
  const [data, setData] = useState<GroupDashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (canSeeRegions) services.regions.list(OPTIONS_QUERY).then((result) => setRegions(result.data)).catch(() => undefined);
  }, [canSeeRegions]);

  useEffect(() => {
    setLoading(true);
    setError('');
    services.dashboard
      .group({ regionId: regionId || undefined, careHomeId: careHomeId || undefined, ...periodFor(Number(months)) })
      .then(setData)
      .catch((problem) => {
        setData(null);
        setError(messageOf(problem));
      })
      .finally(() => setLoading(false));
  }, [regionId, careHomeId, months]);

  const homeOptions = useMemo(() => homes.filter((home) => !regionId || home.regionId === regionId).map((home) => ({ value: home.id, label: home.name })), [homes, regionId]);
  const trendChart = useMemo(() => (data?.complianceTrend ? { ...data.complianceTrend, series: data.complianceTrend.series.slice(0, 1 + MAXIMUM_TREND_REGIONS) } : null), [data]);

  const filters = (
    <div className="card">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        {canSeeRegions ? <SelectField label="Region" value={regionId} onChange={(value) => { setRegionId(value); setCareHomeId(''); }} options={[{ value: '', label: 'All regions' }, ...regions.map((region) => ({ value: region.id, label: region.name }))]} /> : null}
        <SelectField label="Care home" value={careHomeId} onChange={setCareHomeId} options={[{ value: '', label: 'All care homes' }, ...homeOptions]} />
        <SelectField label="Period" value={months} onChange={setMonths} options={PERIOD_PRESETS.map((preset) => ({ value: preset.value, label: preset.label }))} />
      </div>
    </div>
  );

  const hero = <CareHero title="Group overview" subtitle={data ? `${data.scope.label} · ${data.scope.careHomeCount} homes · updated ${formatDateTime(data.generatedAt)}` : 'Compare your homes and regions.'} actions={<Link href="/overview/" className="btn">Back to my overview</Link>} />;

  if (loading && !data) return <><div className="skeleton" style={{ height: 120 }} aria-busy="true" /><div className="skeleton" style={{ height: 240, marginTop: '1rem' }} /></>;
  if (!data) {
    return (
      <>
        {hero}
        {filters}
        <div className="empty" role="alert"><strong>The group overview could not be shown.</strong><div>{error || 'Please try again.'}</div><p><Link href="/overview/">Go to your overview</Link></p></div>
      </>
    );
  }

  const rows = view === 'homes' ? data.homes : data.regions;
  const flagged = data.homes.filter((home) => home.isUnderperforming);
  const missingSections = Object.entries(data.sections).filter(([, allowed]) => !allowed).length;
  return (
    <>
      {hero}
      {filters}
      <div className="stack" style={{ marginTop: '1rem' }} aria-busy={loading}>
        <div className="card flush">
          <div className="row between" style={{ padding: '1rem 1.1rem 0' }}>
            <div>
              <h3 style={{ marginBottom: '.2rem' }}>How the {view === 'homes' ? 'homes' : 'regions'} compare</h3>
              <p className="muted small-text" style={{ margin: 0 }}>
                {flagged.length ? `${flagged.length} ${flagged.length === 1 ? 'home needs' : 'homes need'} attention.` : 'No home is flagged right now.'} Best performing first; use the column buttons to sort.
              </p>
            </div>
            <div className="row" role="group" aria-label="Compare by">
              <button type="button" className={`btn ${view === 'homes' ? 'primary' : ''}`} aria-pressed={view === 'homes'} onClick={() => setView('homes')}>Care homes</button>
              <button type="button" className={`btn ${view === 'regions' ? 'primary' : ''}`} aria-pressed={view === 'regions'} onClick={() => setView('regions')}>Regions</button>
            </div>
          </div>
          <div style={{ padding: '.6rem 1.1rem 1rem' }}><GroupComparisonTable rows={rows} sections={data.sections} isRegion={view === 'regions'} /></div>
          {missingSections ? <p className="muted small-text" style={{ padding: '0 1.1rem 1rem', margin: 0 }}>Some columns are hidden because your role does not include those areas.</p> : null}
        </div>

        <div className="grid two">
          {trendChart ? (
            <div className="card">
              <h3>Compliance over time</h3>
              <p className="muted small-text">Score at the end of each month, rebuilt from approved reviews. It does not replay requirements that later became overdue, so earlier months can read a little higher.</p>
              <LineChart chart={trendChart} unit="%" maximum={100} summary={`Compliance score by month. ${trendChart.series.map((series) => `${series.label}: ${series.values.filter((value) => value !== null).slice(-1)[0] ?? 'no data'} percent most recently`).join('. ')}.`} />
              {(data.complianceTrend?.series.length ?? 0) > 1 + MAXIMUM_TREND_REGIONS ? <p className="muted small-text">The chart shows the first {MAXIMUM_TREND_REGIONS} regions. The table lists all of them.</p> : null}
            </div>
          ) : null}
          {data.incidentsAndComplaints ? (
            <div className="card">
              <h3>Incidents and complaints</h3>
              <p className="muted small-text">How many were reported or received each month.</p>
              <BarChart chart={data.incidentsAndComplaints} unit="" summary={`Incidents reported and complaints received each month between ${data.period.from} and ${data.period.to}.`} />
            </div>
          ) : null}
        </div>

        <div className="grid two">
          {data.recurringFailures ? <RecurringFailures items={data.recurringFailures} /> : null}
          {data.overdueActions ? <OverdueAgeing ageing={data.overdueActions} /> : null}
        </div>
        {data.improvement ? <ImprovementProgress improvement={data.improvement} /> : null}
      </div>
    </>
  );
}
