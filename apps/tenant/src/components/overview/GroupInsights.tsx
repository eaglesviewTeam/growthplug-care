import Link from 'next/link';
import type { GroupImprovement, GroupOverdueAgeing, GroupRecurringFailure } from '@growthplug-care/shared-types';
import { RISK_LEVEL_TONES, StatusFrom, formatDate } from '@growthplug-care/shared-ui';
import { BarChart } from './BarChart';
import styles from './GroupCharts.module.css';

const OPACITIES = [0.35, 0.55, 0.78, 1];

export function RecurringFailures({ items }: { items: GroupRecurringFailure[] }) {
  return (
    <div className="card">
      <h3>Audit questions that keep failing</h3>
      <p className="muted small-text">The same question raised a finding more than once in this period, across audits and homes.</p>
      {items.length === 0 ? <p className="muted">No audit question has failed more than once in this period.</p> : null}
      <ul className={styles.failureList}>
        {items.map((item) => (
          <li key={item.questionId}>
            <div className={styles.failureHead}>
              <strong>{item.title}</strong>
              <StatusFrom map={RISK_LEVEL_TONES} value={item.highestSeverity} />
            </div>
            <div className="cell-sub">
              Failed {item.occurrences} times in {item.auditCount} {item.auditCount === 1 ? 'audit' : 'audits'} · last on {formatDate(item.lastSeenAt)}
            </div>
            <div className="cell-sub">{item.homeNames.join(', ')}</div>
          </li>
        ))}
      </ul>
      <p className="small-text" style={{ marginBottom: 0 }}><Link href="/audits/">See all audits</Link></p>
    </div>
  );
}

export function OverdueAgeing({ ageing }: { ageing: GroupOverdueAgeing }) {
  const biggest = Math.max(1, ...ageing.byHome.map((row) => row.total));
  return (
    <div className="card">
      <div className="row between"><h3>Overdue actions</h3><Link href="/actions/?overdue=true">See them all</Link></div>
      {ageing.total === 0 ? <p className="muted">No action is overdue. Nice work.</p> : null}
      {ageing.total > 0 ? (
        <>
          <ul className={styles.legend} aria-label="How long overdue">
            {ageing.bucketLabels.map((label, index) => (
              <li key={label}>
                <svg className={styles.swatch} viewBox="0 0 26 10" aria-hidden="true"><rect width="26" height="10" rx="3" fill="var(--red)" opacity={OPACITIES[index]} /></svg>
                <span>{label}: <strong>{ageing.totals[index]}</strong></span>
              </li>
            ))}
          </ul>
          <div className="stack" style={{ gap: '.8rem', marginTop: '.8rem' }}>
            {ageing.byHome.map((row) => (
              <div key={row.careHomeId}>
                <div className="row between"><Link href={`/actions/?overdue=true&careHomeId=${row.careHomeId}`}><strong>{row.careHomeName}</strong></Link><span className="cell-sub">{row.total} overdue</span></div>
                <div className={styles.ageBar} style={{ width: `${Math.max(12, (row.total / biggest) * 100)}%` }} role="img" aria-label={ageing.bucketLabels.map((label, index) => `${label}: ${row.buckets[index]}`).join(', ')}>
                  {row.buckets.map((count, index) => (count ? <span key={index} className={styles.ageSegment} style={{ flex: count, background: 'var(--red)', opacity: OPACITIES[index] }} /> : null))}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

export function ImprovementProgress({ improvement }: { improvement: GroupImprovement }) {
  const summary = `Corrective actions raised and closed each month. ${improvement.raised} raised and ${improvement.closed} closed in this period.`;
  return (
    <div className="card">
      <h3>Improvement programme</h3>
      <div className="row" style={{ gap: '1.4rem', marginBottom: '.6rem' }}>
        <div><div className="cell-sub">Closed of raised</div><strong style={{ fontSize: '1.4rem' }}>{improvement.closureRate === null ? 'None raised' : `${improvement.closureRate}%`}</strong></div>
        <div><div className="cell-sub">Raised</div><strong>{improvement.raised}</strong></div>
        <div><div className="cell-sub">Closed</div><strong>{improvement.closed}</strong></div>
        <div><div className="cell-sub">Open now</div><strong>{improvement.openNow}</strong></div>
      </div>
      <BarChart chart={improvement.chart} summary={summary} unit="actions" />
    </div>
  );
}
