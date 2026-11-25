'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PortfolioResponse } from '@growthplug-care/shared-types';
import { KpiCard, PageHeader, RISK_LEVEL_TONES, StatusFrom } from '@growthplug-care/shared-ui';
import { InsightTabs } from '../../../../components/insights/InsightTabs';
import { INSIGHT_DISCLAIMER } from '../../../../constants/insights';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

const movementText = (movement: number | null) => (movement === null ? 'No earlier month' : movement === 0 ? 'No change' : movement > 0 ? `Up ${movement}` : `Down ${Math.abs(movement)}`);

export default function PortfolioPage() {
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    services.insights.portfolio().then(setData).catch((caught) => setError(messageOf(caught)));
  }, []);

  return (
    <>
      <PageHeader title="Group view" subtitle="Every home you oversee, ranked by overall health, and the issues that appear in more than one home." />
      <InsightTabs />
      <div className="alert b" role="note"><span>{INSIGHT_DISCLAIMER}</span></div>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!data && !error ? <div className="skeleton" style={{ height: 240 }} aria-busy="true" /> : null}
      {data ? (
        <div className="stack">
          <div className="grid kpis">
            <KpiCard label="Average health" value={data.averageHealthScore} detail="0 to 100, across your homes" />
            <KpiCard label="Since last month" value={data.averageMovement === null ? '–' : data.averageMovement > 0 ? `+${data.averageMovement}` : data.averageMovement} detail="average change" tone={data.averageMovement !== null && data.averageMovement < 0 ? 'a' : undefined} />
          </div>
          <div className="card flush" style={{ overflowX: 'auto' }}>
            <table className="table">
              <caption className="muted small-text" style={{ textAlign: 'left', padding: '.8rem 1rem 0' }}>Health combines compliance, actions, audits, training, incidents, policies, complaints and maintenance. Missing figures are left out, not counted as zero.</caption>
              <thead><tr><th scope="col">Rank</th><th scope="col">Home</th><th scope="col">Health</th><th scope="col">Since last month</th><th scope="col">Weakest area</th></tr></thead>
              <tbody>
                {data.homes.map((home) => (
                  <tr key={home.careHomeId}>
                    <td>{home.rank}</td>
                    <th scope="row">{home.careHomeName}</th>
                    <td><strong>{home.healthScore}</strong> / 100</td>
                    <td>{movementText(home.movement)}</td>
                    <td>{home.weakestArea ?? '–'}</td>
                  </tr>
                ))}
                {!data.homes.length ? <tr><td colSpan={5} className="muted">No health scores yet. They are measured each day.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Issues appearing in more than one home</h3>
            {data.emergingIssues.length ? (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.8rem' }}>
                {data.emergingIssues.map((issue) => (
                  <li key={issue.title}>
                    <div className="row"><StatusFrom map={RISK_LEVEL_TONES} value={issue.severity} /><strong>{issue.title}</strong></div>
                    <div className="muted">{issue.summary}{issue.insightId ? <> <Link href={`/insights/detail/?id=${issue.insightId}`}>Open the insight</Link></> : null}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="muted" style={{ margin: 0 }}>Nothing is showing up in more than one home right now.</p>}
          </div>
        </div>
      ) : null}
    </>
  );
}
