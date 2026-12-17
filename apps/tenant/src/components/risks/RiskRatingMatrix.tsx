'use client';

import { riskBandFor, type RiskScoringModelInput } from '@growthplug-care/shared-types';
import { humanise } from '@growthplug-care/shared-ui';
import { RISK_BAND_STYLES } from '../../constants/risks';
import styles from './RiskHeatMap.module.css';

interface RiskRatingMatrixProps {
  /** The heading above the grid, such as "Before controls". */
  label: string;
  model: RiskScoringModelInput;
  likelihood: number;
  impact: number;
  onChange: (rating: { likelihood: number; impact: number }) => void;
}

/**
 * The risk assessment matrix as a picker: likelihood up the side, impact along the bottom, each square showing its score
 * and level. Choosing a square sets both ratings at once. Level names are written in each square, so colour is never the
 * only signal.
 */
export function RiskRatingMatrix({ label, model, likelihood, impact, onChange }: RiskRatingMatrixProps) {
  const rows = model.likelihoodLabels.length;
  const columns = model.impactLabels.length;
  const template = `minmax(54px, 1.1fr) repeat(${columns}, minmax(44px, 1fr))`;
  const score = likelihood * impact;
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className={styles.wrap}>
        <div className={styles.grid} style={{ gridTemplateColumns: template }} role="group" aria-label={`${label}: choose how likely and how bad`}>
          {Array.from({ length: rows }, (_, rowIndex) => {
            const row = rows - rowIndex;
            return (
              <div key={row} style={{ display: 'contents' }}>
                <div className={styles.axisLabel}>{row}. {model.likelihoodLabels[row - 1]}</div>
                {Array.from({ length: columns }, (_, columnIndex) => {
                  const column = columnIndex + 1;
                  const cellScore = row * column;
                  const band = riskBandFor(cellScore, model.bandThresholds);
                  const chosen = row === likelihood && column === impact;
                  const colours = RISK_BAND_STYLES[band];
                  return (
                    <button
                      key={column}
                      type="button"
                      className={styles.cell}
                      style={{ background: colours.background, color: colours.color }}
                      aria-pressed={chosen}
                      aria-label={`${model.likelihoodLabels[row - 1]} likelihood, ${model.impactLabels[column - 1]} impact: score ${cellScore}, ${humanise(band)}`}
                      onClick={() => onChange({ likelihood: row, impact: column })}
                    >
                      <span className={styles.count}>{cellScore}</span>
                      <span className={styles.band}>{humanise(band)}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div />
          {model.impactLabels.map((impactLabel, index) => <div key={impactLabel} className={styles.axisLabel}>{index + 1}. {impactLabel}</div>)}
        </div>
      </div>
      <span className="hint">Chosen: {model.likelihoodLabels[likelihood - 1]} likelihood, {model.impactLabels[impact - 1]} impact — score {score}, {humanise(riskBandFor(score, model.bandThresholds))}.</span>
    </div>
  );
}
