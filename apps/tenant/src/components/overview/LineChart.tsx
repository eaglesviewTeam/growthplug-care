'use client';

import { useState } from 'react';
import type { GroupSeries } from '@growthplug-care/shared-types';
import { CHART_COLOUR_COUNT, CHART_DASHES } from '../../constants/dashboard';
import type { ChartProps, ChartTooltipState } from '../../interfaces/dashboard.interface';
import { ChartLegend, ChartTable, ChartTooltip, seriesSlot } from './ChartParts';
import styles from './GroupCharts.module.css';
import { useElementWidth } from './useElementWidth';

const HEIGHT = 230;
const MARGIN = { top: 14, right: 78, bottom: 30, left: 38 };

/** Short month name, with the year on the first label and each January so the axis stays readable. */
const monthAxisLabel = (label: string, withYear: boolean) => (withYear ? `${label.slice(0, 3)} ${label.slice(-2)}` : label.slice(0, 3));

const colourFor = (index: number) => `var(--chart-${(index % CHART_COLOUR_COUNT) + 1})`;

/** Months along the bottom, one line per series. The first series ("overall") is drawn heavier in the page ink. */
export function LineChart({ chart, summary, unit, maximum }: ChartProps) {
  const { reference, width } = useElementWidth<HTMLDivElement>();
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const innerWidth = Math.max(120, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const top = maximum ?? Math.max(5, Math.ceil(Math.max(...chart.series.flatMap((series) => series.values.map((value) => value ?? 0))) / 5) * 5);
  const x = (index: number) => MARGIN.left + (chart.months.length === 1 ? innerWidth / 2 : (innerWidth * index) / (chart.months.length - 1));
  const y = (value: number) => MARGIN.top + innerHeight - (value / top) * innerHeight;
  const ticks = [0, top / 2, top];
  // With a long period, label every other month so labels never overlap.
  const labelEvery = innerWidth / chart.months.length < 56 ? 2 : 1;

  const pathFor = (series: GroupSeries) => {
    let path = '';
    let drawing = false;
    series.values.forEach((value, index) => {
      if (value === null) {
        drawing = false;
        return;
      }
      path += `${drawing ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)} `;
      drawing = true;
    });
    return path;
  };

  const colourSlot = (seriesIndex: number) => seriesSlot(chart.series, seriesIndex);

  // End labels, nudged apart so they never sit on top of each other.
  const endLabels = chart.series
    .map((series, seriesIndex) => {
      const lastIndex = series.values.reduce<number>((found, value, index) => (value === null ? found : index), -1);
      return lastIndex < 0 ? null : { key: series.key, label: series.label, y: y(series.values[lastIndex] as number), seriesIndex };
    })
    .filter((entry): entry is { key: string; label: string; y: number; seriesIndex: number } => entry !== null)
    .sort((first, second) => first.y - second.y);
  for (let index = 1; index < endLabels.length; index++) endLabels[index].y = Math.max(endLabels[index].y, endLabels[index - 1].y + 13);

  function move(event: React.PointerEvent<SVGRectElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = event.clientX - bounds.left;
    const index = Math.min(chart.months.length - 1, Math.max(0, Math.round((position / bounds.width) * (chart.months.length - 1))));
    setHovered(index);
    setTooltip({
      x: x(index),
      y: MARGIN.top,
      title: chart.months[index].label,
      lines: chart.series.map((series, seriesIndex) => ({ label: series.label, value: series.values[index] === null ? 'No data' : `${series.values[index]}${unit === '%' ? '%' : ''}`, colourIndex: colourSlot(seriesIndex) })),
    });
  }

  return (
    <div className={styles.chart}>
      <div className={styles.frame} ref={reference}>
        <svg className={styles.svg} width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={summary}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className={styles.gridLine} x1={MARGIN.left} x2={MARGIN.left + innerWidth} y1={y(tick)} y2={y(tick)} />
              <text className={styles.axisText} x={MARGIN.left - 6} y={y(tick) + 4} textAnchor="end">{Math.round(tick)}{unit === '%' ? '%' : ''}</text>
            </g>
          ))}
          {chart.months.map((month, index) => (index % labelEvery === 0 ? <text key={month.key} className={styles.axisText} x={x(index)} y={HEIGHT - 8} textAnchor="middle">{monthAxisLabel(month.label, index === 0 || month.key.endsWith('-01'))}</text> : null))}
          {hovered !== null ? <line className={styles.crosshair} x1={x(hovered)} x2={x(hovered)} y1={MARGIN.top} y2={MARGIN.top + innerHeight} /> : null}
          {chart.series.map((series, seriesIndex) => {
            const slot = colourSlot(seriesIndex);
            const stroke = slot < 0 ? 'var(--chart-ink)' : colourFor(slot);
            return (
              <g key={series.key}>
                <path className={`${styles.line} ${slot < 0 ? styles.overall : ''}`} d={pathFor(series)} stroke={stroke} strokeDasharray={slot < 0 ? undefined : CHART_DASHES[slot % CHART_DASHES.length] || undefined} />
                {series.values.map((value, index) => (value === null ? null : <circle key={index} className={styles.marker} cx={x(index)} cy={y(value)} r={hovered === index ? 5 : 4} fill={stroke} />))}
              </g>
            );
          })}
          {endLabels.map((entry) => (
            <text key={entry.key} className={styles.endLabel} x={MARGIN.left + innerWidth + 10} y={entry.y + 4}>{entry.label.length > 11 ? `${entry.label.slice(0, 10)}…` : entry.label}</text>
          ))}
          <rect className={styles.hit} x={MARGIN.left} y={MARGIN.top} width={innerWidth} height={innerHeight} onPointerMove={move} onPointerLeave={() => { setTooltip(null); setHovered(null); }} />
        </svg>
        {tooltip ? <ChartTooltip tooltip={tooltip} frameWidth={width} /> : null}
      </div>
      <ChartLegend series={chart.series} lineStyle />
      <button type="button" className={styles.toggle} onClick={() => setShowTable((current) => !current)} aria-expanded={showTable}>{showTable ? 'Hide the table' : 'Show as a table'}</button>
      {showTable ? <ChartTable chart={chart} unit={unit} /> : null}
    </div>
  );
}
