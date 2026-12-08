import Link from 'next/link';
import type { CqcPerformanceResult, CqcRating } from '@growthplug-care/shared-types';
import { StatusBadge } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS, CQC_RATING_TONES } from '../../constants/cqc';

export function RatingBadge({ rating }: { rating: CqcRating | null }) {
  if (!rating) return <StatusBadge tone="n">Not rated yet</StatusBadge>;
  const entry = CQC_RATING_TONES[rating];
  return <StatusBadge tone={entry.tone}>{entry.label}</StatusBadge>;
}

/**
 * Indicative CQC ratings, worked out only from requirements mapped to a CQC domain. A separate measure from the
 * general compliance percentage; the two are never blended.
 */
export function CqcPerformanceCard({ performance, loading = false, title = 'CQC Performance', note }: { performance: CqcPerformanceResult | null; loading?: boolean; title?: string; note?: string }) {
  return (
    <section className="card cqc-card" aria-labelledby="cqc-performance-title">
      <div className="row between">
        <h2 id="cqc-performance-title">{title}</h2>
        <div className="row"><StatusBadge tone="n">Indicative</StatusBadge>{note ? null : <Link href="/compliance/cqc/">Details</Link>}</div>
      </div>
      {note ? <p className="muted small-text" style={{ margin: '.3rem 0 0' }}>{note}</p> : null}
      {loading ? <div className="skeleton" style={{ height: 120, marginTop: '1rem' }} /> : (
        <>
          <div className="cqc-overall">
            <div className="label muted small-text">Overall indicative CQC rating</div>
            <div className="cqc-overall-value"><RatingBadge rating={performance?.overall ?? null} /></div>
            <div className="muted small-text">
              {performance && performance.mappedRequirements > 0
                ? `${performance.overallReason} Based on ${performance.mappedRequirements} requirement${performance.mappedRequirements === 1 ? '' : 's'} mapped to CQC domains, separate from the general compliance percentage.`
                : 'No requirement is mapped to a CQC domain yet. Map requirements on the Add or Edit requirement form.'}
            </div>
          </div>
          <dl className="cqc-ratings">
            {(performance?.domains ?? []).map((entry) => (
              <div key={entry.domain}>
                <dt>{CQC_DOMAIN_LABELS[entry.domain]}</dt>
                <dd><RatingBadge rating={entry.rating} /></dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
