import Link from 'next/link';
import { ArrowRight, CalendarDays, ClipboardList, House, Hourglass, ShieldCheck } from 'lucide-react';
import type { DashboardOverview } from '@growthplug-care/shared-types';
import { ScoreRing } from '@growthplug-care/shared-ui';
import styles from './Overview.module.css';

type Compliance = NonNullable<DashboardOverview['compliance']>;

type SummaryItem = {
  label: string;
  value: number;
  detail: string;
  href: string;
  tone: 'amber' | 'blue' | 'red' | 'purple' | 'green';
  icon: typeof House;
};

export function OverviewSummary({ compliance, audits }: { compliance: Compliance; audits: DashboardOverview['audits'] }) {
  const needsAttention = compliance.breakdown.PARTIALLY_COMPLIANT + compliance.breakdown.NON_COMPLIANT;
  const items: SummaryItem[] = [
    {
      label: 'Needs attention',
      value: needsAttention,
      detail: 'partly or not compliant',
      href: '/compliance/',
      tone: needsAttention ? 'amber' : 'green',
      icon: House,
    },
    {
      label: 'Not assessed yet',
      value: compliance.breakdown.NOT_ASSESSED,
      detail: 'no review on record',
      href: '/compliance/?status=NOT_ASSESSED',
      tone: 'blue',
      icon: ClipboardList,
    },
    {
      label: 'Overdue reviews',
      value: compliance.overdueReviews,
      detail: 'past their due date',
      href: '/compliance/?overdue=true',
      tone: compliance.overdueReviews ? 'red' : 'green',
      icon: CalendarDays,
    },
    {
      label: 'Waiting for approval',
      value: compliance.awaitingApproval,
      detail: 'submitted reviews',
      href: '/compliance/?awaitingApproval=true',
      tone: 'purple',
      icon: Hourglass,
    },
  ];

  if (audits) {
    items.push({
      label: 'Outstanding audits',
      value: audits.scheduled + audits.inProgress,
      detail: audits.scheduled + ' not started · ' + audits.inProgress + ' in progress',
      href: '/audits/',
      tone: 'green',
      icon: ShieldCheck,
    });
  }

  return (
    <div className={styles.summary}>
      <Link href="/compliance/" className={styles.scoreCard}>
        <ScoreRing score={compliance.score} label="Compliance score" />
        <h2>Compliance score</h2>
        <p>{compliance.breakdown.COMPLIANT} of {compliance.applicable} requirements</p>
      </Link>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.label} href={item.href} className={styles.summaryCard + ' ' + styles['summary-card-' + item.tone]}>
            <span className={styles.summaryIcon + ' ' + styles['summary-' + item.tone]}><Icon aria-hidden="true" size={22} /></span>
            <h2>{item.label}</h2>
            <strong className={styles.summaryValue + ' ' + styles['value-' + item.tone]}>{item.value}</strong>
            <span className={styles.summaryDetail}>{item.detail}</span>
            <span className={styles.summaryAction}>View details <ArrowRight aria-hidden="true" size={15} /></span>
          </Link>
        );
      })}
    </div>
  );
}
