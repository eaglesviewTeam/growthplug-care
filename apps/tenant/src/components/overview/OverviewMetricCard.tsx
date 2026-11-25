import Link from 'next/link';
import type { Stat } from './overviewStats';
import styles from './Overview.module.css';

export function OverviewMetricCard({ stat }: { stat: Stat }) {
  const tone = stat.tone ?? 'b';
  return (
    <Link href={stat.href} className={styles.metricCard} aria-label={stat.label + ': ' + stat.value + '. ' + stat.detail}>
      <span className={styles.metricHead}>
        <span className={styles.metricIcon + ' ' + styles['metric-' + tone]}>{stat.icon}</span>
        <span className={styles.metricLabel}>{stat.label}</span>
      </span>
      <strong className={styles.metricValue + ' ' + styles['metricValue-' + tone]}>{stat.value}</strong>
      <span className={styles.metricDetail}>{stat.detail}</span>
    </Link>
  );
}
