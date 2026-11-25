'use client';

import { formatDateTime } from '@growthplug-care/shared-ui';
import type { ObservationSeries } from '@growthplug-care/shared-types';

const WIDTH = 320;
const HEIGHT = 130;
const PAD = { left: 38, right: 10, top: 12, bottom: 20 };

interface ObservationChartProps {
  series: ObservationSeries;
}

const formatValue = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/**
 * A small line chart of one kind of reading. Flagged readings are drawn as diamonds, not just in red, and
 * the same numbers are always available as a table underneath for anyone who cannot read the chart.
 */
export function ObservationChart({ series }: ObservationChartProps) {
  const points = series.points;
  if (!points.length) return null;
  const hasSecondary = points.some((point) => point.valueSecondary !== null);
  const values = points.flatMap((point) => [point.valueNumber as number, ...(point.valueSecondary !== null ? [point.valueSecondary as number] : [])]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const start = new Date(points[0].recordedAt).getTime();
  const end = new Date(points[points.length - 1].recordedAt).getTime();
  const timeSpan = end - start || 1;
  const x = (at: string) => PAD.left + (points.length === 1 ? (WIDTH - PAD.left - PAD.right) / 2 : ((new Date(at).getTime() - start) / timeSpan) * (WIDTH - PAD.left - PAD.right));
  const y = (value: number) => PAD.top + (1 - (value - low) / span) * (HEIGHT - PAD.top - PAD.bottom);
  const line = (pick: (point: (typeof points)[number]) => number | null) =>
    points.filter((point) => pick(point) !== null).map((point, index) => `${index ? 'L' : 'M'}${x(point.recordedAt).toFixed(1)},${y(pick(point) as number).toFixed(1)}`).join(' ');
  const latest = points[points.length - 1];
  const unit = series.unit ? ` ${series.unit}` : '';
  const summary = `${series.label}: ${points.length} reading${points.length === 1 ? '' : 's'}, latest ${formatValue(latest.valueNumber as number)}${latest.valueSecondary !== null ? `/${formatValue(latest.valueSecondary)}` : ''}${unit}.`;

  return (
    <figure className="card" style={{ margin: 0 }}>
      <figcaption className="row between">
        <strong>{series.label}</strong>
        <span className="muted small-text">Latest {formatValue(latest.valueNumber as number)}{latest.valueSecondary !== null ? `/${formatValue(latest.valueSecondary)}` : ''}{unit}</span>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <line x1={PAD.left} x2={WIDTH - PAD.right} y1={HEIGHT - PAD.bottom} y2={HEIGHT - PAD.bottom} style={{ stroke: 'var(--border)' }} />
        <text x={PAD.left - 6} y={y(high) + 4} textAnchor="end" fontSize="10" style={{ fill: 'var(--muted)' }}>{formatValue(high)}</text>
        {high !== low ? <text x={PAD.left - 6} y={y(low) + 4} textAnchor="end" fontSize="10" style={{ fill: 'var(--muted)' }}>{formatValue(low)}</text> : null}
        <text x={PAD.left} y={HEIGHT - 5} fontSize="10" style={{ fill: 'var(--muted)' }}>{new Date(points[0].recordedAt).toLocaleDateString()}</text>
        {points.length > 1 ? <text x={WIDTH - PAD.right} y={HEIGHT - 5} textAnchor="end" fontSize="10" style={{ fill: 'var(--muted)' }}>{new Date(latest.recordedAt).toLocaleDateString()}</text> : null}
        <path d={line((point) => point.valueNumber)} fill="none" strokeWidth="2" style={{ stroke: 'var(--primary)' }} />
        {hasSecondary ? <path d={line((point) => point.valueSecondary)} fill="none" strokeWidth="2" strokeDasharray="5 3" style={{ stroke: 'var(--muted)' }} /> : null}
        {points.map((point, index) => {
          const cx = x(point.recordedAt);
          const cy = y(point.valueNumber as number);
          return point.isFlagged ? (
            <rect key={index} x={cx - 5} y={cy - 5} width="10" height="10" transform={`rotate(45 ${cx} ${cy})`} style={{ fill: 'var(--red)' }} />
          ) : (
            <circle key={index} cx={cx} cy={cy} r="3" style={{ fill: 'var(--primary)' }} />
          );
        })}
      </svg>
      <div className="muted small-text">{hasSecondary ? 'Solid line is the top number, dashed the bottom. ' : ''}A diamond marks a flagged reading.</div>
      <details>
        <summary style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Show as a table</summary>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">When</th><th scope="col">Reading{unit}</th><th scope="col">Flagged</th></tr></thead>
            <tbody>
              {[...points].reverse().map((point, index) => (
                <tr key={index}>
                  <td>{formatDateTime(point.recordedAt)}</td>
                  <td>{formatValue(point.valueNumber as number)}{point.valueSecondary !== null ? `/${formatValue(point.valueSecondary)}` : ''}</td>
                  <td>{point.isFlagged ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
