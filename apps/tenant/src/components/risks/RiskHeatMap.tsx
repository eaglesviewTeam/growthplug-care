'use client';

import type { RiskHeatMap as RiskHeatMapData } from '@growthplug-care/shared-types';
import { humanise } from '@growthplug-care/shared-ui';
import { RISK_BAND_STYLES } from '../../constants/risks';
import styles from './RiskHeatMap.module.css';

interface RiskHeatMapProps {
  data: RiskHeatMapData;
  selected: { likelihood: number; impact: number } | null;
  onSelect: (cell: { likelihood: number; impact: number } | null) => void;
}

/** Likelihood (up the side) by impact (along the bottom). Counts and band names are written in each cell, so colour is never the only signal. */
export function RiskHeatMap({ data, selected, onSelect }: RiskHeatMapProps) {
  const columns = data.impactLabels.length;
  const rows = data.likelihoodLabels.length;
  const template = `minmax(54px, 1.1fr) repeat(${columns}, minmax(44px, 1fr))`;
  return (
    <div>
      <div className={styles.wrap}>
        <div className={styles.grid} style={{ gridTemplateColumns: template }} role="group" aria-label={`Risk heat map, ${data.basis} scores. ${data.total} risks.`}>
          {Array.from({ length: rows }, (_, rowIndex) => {
            const likelihood = rows - rowIndex;
            return (
              <div key={likelihood} style={{ display: 'contents' }}>
                <div className={styles.axisLabel}>{likelihood}. {data.likelihoodLabels[likelihood - 1]}</div>
                {Array.from({ length: columns }, (_, columnIndex) => {
                  const impact = columnIndex + 1;
                  const cell = data.cells.find((entry) => entry.likelihood === likelihood && entry.impact === impact);
                  if (!cell) return <div key={impact} />;
                  const isSelected = selected?.likelihood === likelihood && selected.impact === impact;
                  const style = RISK_BAND_STYLES[cell.band];
                  return (
                    <button
                      key={impact}
                      type="button"
                      className={styles.cell}
                      style={{ background: style.background, color: style.color }}
                      aria-pressed={isSelected}
                      aria-label={`${data.likelihoodLabels[likelihood - 1]} likelihood, ${data.impactLabels[impact - 1]} impact: score ${cell.score}, ${humanise(cell.band)} band, ${cell.count} ${cell.count === 1 ? 'risk' : 'risks'}`}
                      onClick={() => onSelect(isSelected ? null : { likelihood, impact })}
                    >
                      <span className={styles.count}>{cell.count}</span>
                      <span className={styles.band}>{humanise(cell.band)}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div />
          {data.impactLabels.map((label, index) => <div key={label} className={styles.axisLabel}>{index + 1}. {label}</div>)}
        </div>
      </div>
      <div className={styles.legend} aria-hidden="true">
        {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((band) => <span key={band}><span className={styles.swatch} style={{ background: RISK_BAND_STYLES[band].color }} />{humanise(band)}</span>)}
      </div>
    </div>
  );
}
