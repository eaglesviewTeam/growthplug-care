import Link from 'next/link';
import { ArrowRight, CircleAlert, Clock, ShieldCheck, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { ScoreRing } from '@growthplug-care/shared-ui';
import styles from './Overview.module.css';

type Compliance = NonNullable<DashboardOverview['compliance']>;

type SummaryCard = {
  label: string;
  value: number;
  detail: string;
  href: string;
  tone: 'amber' | 'red' | 'blue';
  icon: LucideIcon;
};

export function OverviewSummary({ compliance, audits }: { compliance: Compliance; audits: DashboardOverview['audits'] }) {
  const needsAttention = compliance.breakdown.PARTIALLY_COMPLIANT + compliance.breakdown.NON_COMPLIANT;
  const items: SummaryCard[] = [
    {
      label: 'Needs Attention',
      value: needsAttention,
      detail: 'Require action',
      href: '/compliance/register/',
      tone: 'amber',
      icon: CircleAlert,
    },
    {
      label: 'Overdue Reviews',
      value: compliance.overdueReviews,
      detail: 'Past their due date',
      href: '/compliance/register/?overdue=true',
      tone: 'red',
      icon: Clock,
    },
  ];

  if (audits) {
    items.push({
      label: 'Outstanding Audits',
      value: audits.scheduled + audits.inProgress,
      detail: audits.overdue ? audits.overdue + ' past their due date' : 'Awaiting completion',
      href: '/audits/',
      tone: 'blue',
      icon: ShieldCheck,
    });
  }

  return (
    <div className={styles.summary}>
      <Link href="/compliance/register/" className={styles.scoreCard}>
        <ScoreRing score={compliance.score} label="Compliance score" />
        <div className={styles.scoreCopy}>
          <h2>Compliance Score</h2>
          <span>{compliance.breakdown.COMPLIANT} of {compliance.applicable} requirements</span>
          <strong><TrendingUp aria-hidden="true" size={17} /> On track</strong>
        </div>
      </Link>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.label} href={item.href} className={styles.summaryCard + ' ' + styles['summary-card-' + item.tone]}>
            <span className={styles.summaryIcon + ' ' + styles['summary-' + item.tone]}><Icon aria-hidden="true" size={33} /></span>
            <div className={styles.summaryCopy}>
              <h2>{item.label}</h2>
              <strong className={styles.summaryValue + ' ' + styles['value-' + item.tone]}>{item.value}</strong>
              <span className={styles.summaryDetail}>{item.detail}</span>
            </div>
            <span className={styles.summaryArrow}><ArrowRight aria-hidden="true" size={18} /></span>
          </Link>
        );
      })}
    </div>
  );
}
