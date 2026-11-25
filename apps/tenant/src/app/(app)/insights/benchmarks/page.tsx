'use client';

import { useEffect, useState } from 'react';
import type { BenchmarkMetricKey, BenchmarkResponse } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, StatusFrom, formatDate, toast } from '@growthplug-care/shared-ui';
import { BenchmarkChart } from '../../../../components/insights/BenchmarkChart';
import { InsightTabs } from '../../../../components/insights/InsightTabs';
import { BENCHMARK_METRIC_OPTIONS, INSIGHT_DISCLAIMER, STANDING_LABELS } from '../../../../constants/insights';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';

export default function BenchmarksPage() {
  const canRefresh = useOrganisationPermission('insight:configure');
  const [metric, setMetric] = useState('');
  const [data, setData] = useState<BenchmarkResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError('');
    services.insights.benchmarks(metric ? { metric } : undefined).then(setData).catch((caught) => setError(messageOf(caught)));
  }, [metric]);

  async function refresh() {
    setBusy(true);
    try {
      const result = await services.insights.refreshBenchmarks();
      toast(`${result.snapshots} homes measured.`);
      setData(await services.insights.benchmarks(metric ? { metric } : undefined));
    } catch (caught) {
      toast(messageOf(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  const selected = (metric || null) as BenchmarkMetricKey | null;
  return (
    <>
      <PageHeader
        title="Compare homes"
        subtitle={data?.peerCount ? `${data.peerCount} homes, month starting ${formatDate(data.periodStart)}. Homes you do not manage are shown without names.` : 'How each home compares with the others.'}
        actions={canRefresh ? <button type="button" className="btn" onClick={refresh} disabled={busy}>{busy ? 'Measuring…' : 'Measure again'}</button> : undefined}
      />
      <InsightTabs />
      <div className="alert b" role="note"><span>{INSIGHT_DISCLAIMER}</span></div>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!data && !error ? <div className="skeleton" style={{ height: 240 }} aria-busy="true" /> : null}
      {data && !data.homes.length ? <div className="card empty"><strong>No comparison yet</strong><p>Figures are measured each day. Check back tomorrow{canRefresh ? ', or press “Measure again”' : ''}.</p></div> : null}
      {data?.homes.length ? (
        <div className="stack">
          <div className="card">
            <div style={{ maxWidth: 320, marginBottom: '1rem' }}>
              <SelectField label="Measure" value={metric} onChange={setMetric} options={[{ value: '', label: 'Overall' }, ...BENCHMARK_METRIC_OPTIONS]} />
            </div>
            <BenchmarkChart homes={data.homes} metric={selected} />
          </div>
          {data.strengths.length || data.weaknesses.length ? (
            <div className="grid auto">
              <div className="card"><h3 style={{ marginTop: 0 }}>Strengths</h3>{data.strengths.length ? <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>{data.strengths.map((text) => <li key={text}>{text}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>None stand out yet.</p>}</div>
              <div className="card"><h3 style={{ marginTop: 0 }}>Needs work</h3>{data.weaknesses.length ? <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>{data.weaknesses.map((text) => <li key={text}>{text}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Nothing is in the weakest quarter.</p>}</div>
            </div>
          ) : null}
          <div className="card flush" style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead><tr><th scope="col">Home</th><th scope="col">Rank</th>{data.homes[0].metrics.map((entry) => <th scope="col" key={entry.key}>{entry.label}</th>)}</tr></thead>
              <tbody>
                {data.homes.map((home) => (
                  <tr key={home.careHomeId}>
                    <th scope="row">{home.label}</th>
                    <td>{home.rank ?? '–'}</td>
                    {home.metrics.map((entry) => (
                      <td key={entry.key}>
                        <div>{entry.value === null ? '–' : `${entry.value}${entry.unit === '%' ? '%' : ''}`}</div>
                        <div className="small-text"><StatusFrom map={STANDING_LABELS} value={entry.standing} /></div>
                        {entry.peerMedian !== null ? <div className="muted small-text">median {entry.peerMedian}</div> : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
