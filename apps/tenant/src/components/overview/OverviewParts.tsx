import Link from 'next/link';
import type { DashboardOverview, HomeComparisonRow } from '@growthplug-care/shared-types';
import { COMPLIANCE_STATUS_TONES, ProgressBar, StatusFrom, describeDue, formatDate, formatDateTime, humanise } from '@growthplug-care/shared-ui';
import { COMPLIANCE_STATUSES } from '@growthplug-care/shared-types';

export function StatusBreakdown({ compliance }: { compliance: NonNullable<DashboardOverview['compliance']> }) {
  return (
    <div className="card">
      <h3>Where each requirement stands</h3>
      <div className="stack" style={{ gap: '.6rem' }}>
        {COMPLIANCE_STATUSES.map((status) => (
          <div key={status} className="row between">
            <StatusFrom map={COMPLIANCE_STATUS_TONES} value={status} />
            <Link href={`/compliance/?status=${status}`}><strong>{compliance.breakdown[status]}</strong></Link>
          </div>
        ))}
      </div>
      <p className="note muted small-text" style={{ marginBottom: 0 }}>
        The score counts compliant requirements out of everything that applies. Anything not yet assessed counts against it, so nothing is hidden.
      </p>
    </div>
  );
}

export function UpcomingReviews({ items }: { items: DashboardOverview['upcomingReviews'] }) {
  return (
    <div className="card">
      <div className="row between"><h3>Reviews coming up</h3><Link href="/compliance/">See all</Link></div>
      {items.length === 0 ? <p className="muted">Nothing is due soon.</p> : null}
      <ul className="timeline">
        {items.map((item) => (
          <li key={item.assignmentId}>
            <time className={item.isOverdue ? 'tone-r' : undefined}>{describeDue(item.nextReviewDate)}</time>
            <div>
              <Link href={`/compliance/detail/?id=${item.assignmentId}`}><strong>{item.requirementTitle}</strong></Link>
              <div className="cell-sub">{item.careHomeName} · {formatDate(item.nextReviewDate)}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HomeComparison({ homes }: { homes: HomeComparisonRow[] }) {
  return (
    <div className="card">
      <h3>Care homes, lowest score first</h3>
      <div className="stack" style={{ gap: '.8rem' }}>
        {homes.map((home) => (
          <div key={home.careHomeId}>
            <div className="row between">
              <Link href={`/compliance/?careHomeId=${home.careHomeId}`}><strong>{home.careHomeName}</strong></Link>
              <span className="cell-sub">{home.regionName ?? ''}{home.overdueReviews ? ` · ${home.overdueReviews} overdue` : ''}</span>
            </div>
            <ProgressBar percent={home.score} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RecentActivity({ items }: { items: DashboardOverview['recentActivity'] }) {
  if (!items.length) return null;
  return (
    <div className="card">
      <h3>Recent activity</h3>
      <ul className="timeline">
        {items.map((item) => (
          <li key={item.id}>
            <time>{formatDateTime(item.createdAt)}</time>
            <div><strong>{humanise(item.action.replace(/\./g, ' '))}</strong><div className="cell-sub">{item.actorName ?? 'System'}</div></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
