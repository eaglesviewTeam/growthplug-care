'use client';

import {
  inherentRiskScore,
  residualRiskScore,
  riskBandFor,
  type ControlEffectiveness,
  type RiskScoringModelInput,
} from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES, StatusFrom } from '@growthplug-care/shared-ui';

interface RiskScorePreviewProps {
  model: RiskScoringModelInput;
  likelihood: number;
  impact: number;
  controlEffectiveness: ControlEffectiveness;
  /** The rating after controls, on the same grid as the one before. When given it decides the after-controls score. */
  residualLikelihood?: number;
  residualImpact?: number;
}

/** Shows the scores a rating will give, using the same arithmetic as the server. */
export function RiskScorePreview({ model, likelihood, impact, controlEffectiveness, residualLikelihood, residualImpact }: RiskScorePreviewProps) {
  const inherent = inherentRiskScore(likelihood, impact);
  const residual = residualLikelihood && residualImpact ? residualLikelihood * residualImpact : residualRiskScore(inherent, controlEffectiveness, model);
  return (
    <div className="card" aria-live="polite" style={{ background: 'var(--bg)' }}>
      <div className="grid auto" style={{ gap: '.8rem' }}>
        <div>
          <div className="muted small-text">Before controls</div>
          <strong>{inherent}</strong> <StatusFrom map={RISK_LEVEL_TONES} value={riskBandFor(inherent, model.bandThresholds)} />
        </div>
        <div>
          <div className="muted small-text">After controls</div>
          <strong>{residual}</strong> <StatusFrom map={RISK_LEVEL_TONES} value={riskBandFor(residual, model.bandThresholds)} />
        </div>
      </div>
    </div>
  );
}
