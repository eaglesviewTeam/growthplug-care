import Link from 'next/link';
import type { CqcOverview } from '@growthplug-care/shared-types';
import { StatusBadge, formatDate } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_LABELS } from '../../constants/cqc';
import { DOMAIN_RESULT_LABELS } from '../../constants/cqc-ui';
import { RatingBadge } from './CqcPerformanceCard';

/**
 * The latest approved mock inspection rating. One care home per card; with no home chosen it shows the average of each
 * home's newest approved inspection, labelled "All care homes". The Inspections > CQC overview and the Compliance
 * overview both use this card, so the two always agree.
 */
export function LatestMockRatingCard({ approved, loading = false, title = 'CQC Performance', showDetailsLink = false }: { approved: CqcOverview['latestApproved']; loading?: boolean; title?: string; showDetailsLink?: boolean }) {
  return (
    <section className="card cqc-card" aria-labelledby="latest-mock-title">
      <div className="row between">
        <h2 id="latest-mock-title" style={{ margin: 0, fontSize: '1.05rem' }}>{title}</h2>
        <div className="row"><StatusBadge tone="n">Indicative</StatusBadge>{showDetailsLink ? <Link href="/compliance/cqc/">Details</Link> : null}</div>
      </div>
      {loading ? <div className="skeleton" style={{ height: 120, marginTop: '1rem' }} /> : approved ? (
        <>
          <div className="cqc-overall">
            <div className="label muted small-text">Latest mock inspection rating</div>
            <div className="muted small-text">
              {approved.homesCounted > 1 ? <>{approved.careHomeName} · average of {approved.homesCounted} homes · newest approval {formatDate(approved.decidedAt)}</> : <><Link href={`/compliance/cqc/assessments/detail/?id=${approved.id}`}>{approved.name}</Link> · {approved.careHomeName} · approved {formatDate(approved.decidedAt)} · rating rules v{approved.methodologyVersion}</>}
            </div>
            <div className="cqc-overall-value">{approved.overall.rating ? <RatingBadge rating={approved.overall.rating} /> : <StatusBadge tone="n">{approved.overall.status === 'INSUFFICIENT_EVIDENCE' ? 'Insufficient evidence' : 'Not rated'}</StatusBadge>}</div>
            <div className="muted small-text">{approved.overall.explanation.join(' ')}</div>
          </div>
          <dl className="cqc-ratings">
            {approved.domains.map((entry) => (
              <div key={entry.domain}>
                <dt>{CQC_DOMAIN_LABELS[entry.domain]}</dt>
                <dd>{entry.rating ? <RatingBadge rating={entry.rating} /> : <StatusBadge tone="n">{DOMAIN_RESULT_LABELS[entry.status]}</StatusBadge>}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p className="muted">No mock inspection has been approved yet. Start a mock inspection to get an approved rating.</p>}
    </section>
  );
}
