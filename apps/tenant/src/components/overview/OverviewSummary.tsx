import Link from 'next/link';
import { ArrowRight, CircleAlert, Clock, ShieldCheck } from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { ScoreRing } from '@growthplug-care/shared-ui';
import styles from './Overview.module.css';

type Compliance = NonNullable<DashboardOverview['compliance']>;

/** The four headline numbers across the top: score, needs attention, overdue reviews, outstanding audits. */
export function OverviewSummary({ compliance, audits }: { compliance: Compliance; audits: DashboardOverview['audits'] }) {
  const needsAttention = compliance.breakdown.PARTIALLY_COMPLIANT + compliance.breakdown.NON_COMPLIANT;
  const outstanding = audits ? audits.scheduled + audits.inProgress : 0;
  const scoreText = compliance.score >= 80 ? 'On track' : compliance.score >= 50 ? 'Needs work' : 'Off track';

  return (
    <div className={styles.summary}>
      <Link href="/compliance/" className={`${styles.card} ${styles.green}`}>
        <ScoreRing score={compliance.score} label="Compliance score" />
        <div className={styles.cardText}>
          <h2>Compliance score</h2>
          <p>{compliance.breakdown.COMPLIANT} of {compliance.applicable} requirements</p>
          <strong className={styles.trend}><ShieldCheck aria-hidden="true" size={16} /> {scoreText}</strong>
        </div>
        <ArrowRight className={styles.go} aria-hidden="true" size={18} />
      </Link>
      <Link href="/compliance/?status=NON_COMPLIANT" className={`${styles.card} ${needsAttention ? styles.amber : styles.green}`}>
        <CircleAlert className={styles.bigIcon} aria-hidden="true" size={46} />
        <div className={styles.cardText}>
          <h2>Needs attention</h2>
          <span className={styles.number}>{needsAttention}</span>
          <p>{needsAttention ? 'Require action' : 'Nothing needs action'}</p>
        </div>
        <ArrowRight className={styles.go} aria-hidden="true" size={18} />
      </Link>
      <Link href="/compliance/?overdue=true" className={`${styles.card} ${compliance.overdueReviews ? styles.red : styles.green}`}>
        <Clock className={styles.bigIcon} aria-hidden="true" size={46} />
        <div className={styles.cardText}>
          <h2>Overdue reviews</h2>
          <span className={styles.number}>{compliance.overdueReviews}</span>
          <p>Past their due date</p>
        </div>
        <ArrowRight className={styles.go} aria-hidden="true" size={18} />
      </Link>
      {audits ? (
        <Link href="/audits/" className={`${styles.card} ${styles.blue}`}>
          <ShieldCheck className={styles.bigIcon} aria-hidden="true" size={46} />
          <div className={styles.cardText}>
            <h2>Outstanding audits</h2>
            <span className={styles.number}>{outstanding}</span>
            <p>{audits.overdue ? `${audits.overdue} past their due date` : 'Awaiting completion'}</p>
          </div>
          <ArrowRight className={styles.go} aria-hidden="true" size={18} />
        </Link>
      ) : null}
    </div>
  );
}
