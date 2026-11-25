import type { GroupSeries, GroupSeriesChart } from '@growthplug-care/shared-types';
import { CHART_COLOUR_COUNT, CHART_DASHES } from '../../constants/dashboard';
import type { ChartTooltipState } from '../../interfaces/dashboard.interface';
import styles from './GroupCharts.module.css';

/** A series draws in colour slot 1 to 4; an "overall" first series uses the page ink and does not take a slot. */
export const seriesSlot = (series: GroupSeries[], index: number): number => (series[0]?.key === 'overall' ? index - 1 : index);

export function ChartLegend({ series, lineStyle }: { series: GroupSeries[]; lineStyle?: boolean }) {
  return (
    <ul className={styles.legend} aria-label="Chart key">
      {series.map((entry, index) => {
        const slot = seriesSlot(series, index);
        const colour = slot < 0 ? 'var(--chart-ink)' : `var(--chart-${(slot % CHART_COLOUR_COUNT) + 1})`;
        return (
          <li key={entry.key}>
            <svg className={styles.swatch} viewBox="0 0 26 10" aria-hidden="true">
              {lineStyle ? <line x1="0" x2="26" y1="5" y2="5" stroke={colour} strokeWidth={slot < 0 ? 3 : 2} strokeDasharray={slot < 0 ? undefined : CHART_DASHES[slot % CHART_DASHES.length] || undefined} /> : <rect x="0" y="0" width="26" height="10" rx="3" fill={colour} />}
            </svg>
            <span>{entry.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function ChartTooltip({ tooltip, frameWidth }: { tooltip: ChartTooltipState; frameWidth: number }) {
  const flip = tooltip.x > frameWidth * 0.6;
  return (
    <div className={styles.tooltip} role="status" style={{ top: tooltip.y, left: flip ? undefined : tooltip.x + 12, right: flip ? frameWidth - tooltip.x + 12 : undefined }}>
      <strong>{tooltip.title}</strong>
      {tooltip.lines.map((line) => (
        <div key={line.label} className={styles.tooltipRow}>
          <span><i className={styles.dot} style={{ background: line.colourIndex < 0 ? 'var(--chart-ink)' : `var(--chart-${(line.colourIndex % CHART_COLOUR_COUNT) + 1})` }} />{line.label}</span>
          <span>{line.value}</span>
        </div>
      ))}
    </div>
  );
}

/** The same numbers as the chart, for anyone who cannot read it or prefers figures. */
export function ChartTable({ chart, unit }: { chart: GroupSeriesChart; unit: string }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className="muted small-text" style={{ textAlign: 'left' }}>Values by month{unit === '%' ? ' (percent)' : ''}</caption>
        <thead>
          <tr><th scope="col">Month</th>{chart.series.map((series) => <th key={series.key} scope="col">{series.label}</th>)}</tr>
        </thead>
        <tbody>
          {chart.months.map((month, index) => (
            <tr key={month.key}>
              <th scope="row">{month.label}</th>
              {chart.series.map((series) => <td key={series.key}>{series.values[index] === null ? '–' : `${series.values[index]}${unit === '%' ? '%' : ''}`}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
