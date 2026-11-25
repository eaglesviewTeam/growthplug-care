'use client';

import { useState } from 'react';
import { CHART_COLOUR_COUNT } from '../../constants/dashboard';
import type { ChartProps, ChartTooltipState } from '../../interfaces/dashboard.interface';
import { ChartLegend, ChartTable, ChartTooltip } from './ChartParts';
import styles from './GroupCharts.module.css';
import { useElementWidth } from './useElementWidth';

const HEIGHT = 220;
const MARGIN = { top: 12, right: 10, bottom: 30, left: 34 };
const GAP = 2;

/** Months along the bottom, one bar per series in each month, with a 2px gap between bars and rounded ends. */
export function BarChart({ chart, summary, unit }: ChartProps) {
  const { reference, width } = useElementWidth<HTMLDivElement>();
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
  const [showTable, setShowTable] = useState(false);

  const innerWidth = width - MARGIN.left - MARGIN.right;
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const largest = Math.max(1, ...chart.series.flatMap((series) => series.values.map((value) => value ?? 0)));
  const top = largest <= 4 ? 4 : Math.ceil(largest / 4) * 4;
  const groupWidth = innerWidth / chart.months.length;
  const barWidth = Math.max(4, Math.min(28, (groupWidth - 8) / chart.series.length - GAP));
  const y = (value: number) => MARGIN.top + innerHeight - (value / top) * innerHeight;
  const labelEvery = groupWidth < 48 ? 2 : 1;

  function show(index: number) {
    setTooltip({
      x: MARGIN.left + groupWidth * index + groupWidth / 2,
      y: MARGIN.top,
      title: chart.months[index].label,
      lines: chart.series.map((series, seriesIndex) => ({ label: series.label, value: `${series.values[index] ?? 0}`, colourIndex: seriesIndex })),
    });
  }

  return (
    <div className={styles.chart}>
      <div className={styles.frame} ref={reference}>
        <svg className={styles.svg} width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={summary}>
          {[0, top / 2, top].map((tick) => (
            <g key={tick}>
              <line className={styles.gridLine} x1={MARGIN.left} x2={MARGIN.left + innerWidth} y1={y(tick)} y2={y(tick)} />
              <text className={styles.axisText} x={MARGIN.left - 6} y={y(tick) + 4} textAnchor="end">{Math.round(tick)}</text>
            </g>
          ))}
          {chart.months.map((month, index) => {
            const groupStart = MARGIN.left + groupWidth * index + (groupWidth - chart.series.length * (barWidth + GAP) + GAP) / 2;
            return (
              <g key={month.key} onPointerEnter={() => show(index)} onPointerLeave={() => setTooltip(null)} onFocus={() => show(index)} onBlur={() => setTooltip(null)} tabIndex={0} aria-label={`${month.label}: ${chart.series.map((series) => `${series.label} ${series.values[index] ?? 0}`).join(', ')}`}>
                <rect className={styles.hit} x={MARGIN.left + groupWidth * index} y={MARGIN.top} width={groupWidth} height={innerHeight} />
                {chart.series.map((series, seriesIndex) => {
                  const value = series.values[index] ?? 0;
                  const barHeight = Math.max(value > 0 ? 3 : 0, MARGIN.top + innerHeight - y(value));
                  return <rect key={series.key} className={styles.bar} x={groupStart + seriesIndex * (barWidth + GAP)} y={MARGIN.top + innerHeight - barHeight} width={barWidth} height={barHeight} rx={Math.min(4, barWidth / 2)} fill={`var(--chart-${(seriesIndex % CHART_COLOUR_COUNT) + 1})`} />;
                })}
                {index % labelEvery === 0 ? <text className={styles.axisText} x={MARGIN.left + groupWidth * index + groupWidth / 2} y={HEIGHT - 8} textAnchor="middle">{month.label.slice(0, 3)}</text> : null}
              </g>
            );
          })}
        </svg>
        {tooltip ? <ChartTooltip tooltip={tooltip} frameWidth={width} /> : null}
      </div>
      <ChartLegend series={chart.series} />
      <button type="button" className={styles.toggle} onClick={() => setShowTable((current) => !current)} aria-expanded={showTable}>{showTable ? 'Hide the table' : 'Show as a table'}</button>
      {showTable ? <ChartTable chart={chart} unit={unit} /> : null}
    </div>
  );
}
