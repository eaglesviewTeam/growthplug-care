'use client';

import { useState } from 'react';
import { StatusFrom } from '@growthplug-care/shared-ui';
import { STANDING_LABELS } from '../../constants/insights';
import type { BenchmarkBar, BenchmarkChartProps } from '../../interfaces/insight.interface';

/**
 * Where each home stands among its peers, 0 (weakest) to 100 (strongest), as one set of bars in a single hue. Names and
 * numbers are text beside each bar, so nothing depends on colour or on seeing the drawing; a table sits underneath.
 */
export function BenchmarkChart({ homes, metric }: BenchmarkChartProps) {
  const [showTable, setShowTable] = useState(false);
  const bars: BenchmarkBar[] = homes
    .map((home) => ({
      label: home.label,
      value: metric ? home.metrics.find((entry) => entry.key === metric)?.percentile ?? -1 : home.overallPercentile ?? -1,
      isOwnHome: home.isOwnHome,
      rank: home.rank,
    }))
    .filter((bar) => bar.value >= 0);
  const summary = bars.length ? `Standing of ${bars.length} homes, 0 to 100. ${bars.map((bar) => `${bar.label} ${bar.value}`).join('; ')}.` : 'No standings to show yet.';

  return (
    <div>
      <div className="row between" style={{ marginBottom: '.6rem' }}>
        <strong>{metric ? 'Standing on this measure' : 'Overall standing'} (100 is best)</strong>
        <button type="button" className="btn small" onClick={() => setShowTable((value) => !value)} aria-pressed={showTable}>{showTable ? 'Hide table' : 'Show as table'}</button>
      </div>
      {bars.length ? (
        <ul role="list" aria-label={summary} style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.5rem' }}>
          {bars.map((bar) => (
            <li key={bar.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 30%) 1fr 3rem', gap: '.6rem', alignItems: 'center', minHeight: 44 }} title={`${bar.label}: ${bar.value} out of 100`}>
              <span style={{ overflowWrap: 'anywhere', fontWeight: bar.isOwnHome ? 700 : 400 }}>{bar.label}{bar.isOwnHome ? ' (yours)' : ''}</span>
              <svg viewBox="0 0 100 14" preserveAspectRatio="none" width="100%" height="14" aria-hidden="true" focusable="false">
                <rect x="0" y="0" width="100" height="14" rx="4" fill="var(--border)" />
                <rect x="0" y="0" width={Math.max(2, bar.value)} height="14" rx="4" fill="var(--primary)" opacity={bar.isOwnHome ? 1 : 0.55} />
              </svg>
              <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{bar.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">There are not enough homes with figures to compare yet.</p>
      )}
      {showTable ? (
        <div className="table-wrap" style={{ marginTop: '1rem', overflowX: 'auto' }}>
          <table className="table">
            <caption className="muted small-text" style={{ textAlign: 'left' }}>{summary}</caption>
            <thead><tr><th scope="col">Home</th><th scope="col">Rank</th><th scope="col">Standing</th><th scope="col">How it compares</th></tr></thead>
            <tbody>
              {homes.map((home) => {
                const entry = metric ? home.metrics.find((item) => item.key === metric) : null;
                const standing = entry ? entry.standing : home.overallPercentile === null ? 'NO_DATA' : home.overallPercentile >= 75 ? 'STRENGTH' : home.overallPercentile <= 25 ? 'WEAKNESS' : 'TYPICAL';
                return (
                  <tr key={home.careHomeId}>
                    <th scope="row">{home.label}</th>
                    <td>{home.rank ?? '–'}</td>
                    <td>{(metric ? entry?.percentile : home.overallPercentile) ?? '–'}</td>
                    <td><StatusFrom map={STANDING_LABELS} value={standing} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
