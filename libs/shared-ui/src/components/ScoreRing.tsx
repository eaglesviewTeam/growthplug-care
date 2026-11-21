import { SCORE_FAIR_THRESHOLD, SCORE_GOOD_THRESHOLD } from '../constants/status-tones.constant';
import type { ScoreRingProps } from '../interfaces/ui.interface';

export function ScoreRing({ score, label }: ScoreRingProps) {
  const colour = score >= SCORE_GOOD_THRESHOLD ? 'var(--green)' : score >= SCORE_FAIR_THRESHOLD ? 'var(--amber)' : 'var(--red)';
  return (
    <div role="img" aria-label={`${label ?? 'Score'}: ${score} percent`}>
      <div className="ring" style={{ background: `conic-gradient(${colour} ${score * 3.6}deg, var(--border) 0)` }}>
        <i>{score}%</i>
      </div>
    </div>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const tone = percent >= SCORE_GOOD_THRESHOLD ? '' : percent >= SCORE_FAIR_THRESHOLD ? 'a' : 'r';
  return (
    <div className="row" style={{ flexWrap: 'nowrap' }}>
      <div className={`bar ${tone}`} role="presentation"><i style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></div>
      <b>{percent}%</b>
    </div>
  );
}
