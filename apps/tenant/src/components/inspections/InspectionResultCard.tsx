import type { CqcAssessmentResult } from '@growthplug-care/shared-types';
import { StatusBadge } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS } from '../../constants/cqc';
import { DOMAIN_RESULT_LABELS } from '../../constants/cqc-ui';
import { RatingBadge } from '../compliance/CqcPerformanceCard';

/** The rating the engine works out from the item scores, overall and for each key question. */
export function InspectionResultCard({ result, approved }: { result: CqcAssessmentResult; approved: boolean }) {
  return (
    <section className="card" aria-labelledby="result-title">
      <div className="row between"><h2 id="result-title" style={{ margin: 0, fontSize: '1.05rem' }}>{approved ? 'Approved result' : 'Indicative result so far'}</h2><StatusBadge tone="n">Rules v{result.methodologyVersion}</StatusBadge></div>
      <div className="cqc-overall">
        <div className="cqc-overall-value">{result.overall.rating ? <RatingBadge rating={result.overall.rating} /> : <StatusBadge tone="n">Not rated yet</StatusBadge>}</div>
        <div className="muted small-text">{result.overall.explanation.join(' ') || 'Answer the questions to see a result.'}</div>
        {result.requiresManualReview ? <div className="alert a" style={{ marginTop: '.6rem', marginBottom: 0 }}><span><strong>A person must look closely before this is approved.</strong> {result.reviewReasons.join(' ')}</span></div> : null}
      </div>
      <dl className="cqc-ratings">
        {result.domains.map((entry) => (
          <div key={entry.domain}>
            <dt>{CQC_DOMAIN_LABELS[entry.domain]}{entry.percent !== undefined && entry.percent !== null ? ` · ${entry.percent}%` : ''}</dt>
            <dd>{entry.rating ? <RatingBadge rating={entry.rating} /> : <StatusBadge tone="n">{DOMAIN_RESULT_LABELS[entry.status]}</StatusBadge>}<div className="cell-sub">{entry.explanation[entry.explanation.length - 1]}</div></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
