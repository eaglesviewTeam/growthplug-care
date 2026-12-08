import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { StatGroup } from './overviewStats';
import styles from './Overview.module.css';

/** One titled panel of small numbers. The pill counts what needs a look and opens the first of them. */
export function StatGroupCard({ group, tone }: { group: StatGroup; tone: 'quality' | 'safety' | 'operations' | 'admin' }) {
  const notAssessed = group.stats.find((stat) => stat.label === 'Not assessed yet');
  const attentionCount = group.title === 'Compliance & Quality' ? Number(notAssessed?.value ?? 0) : 0;
  return (
    <section className={styles.group + ' ' + styles['group-' + tone]} aria-label={group.title}>
      <header className={styles.groupHead}>
        <h2>{group.icon}{group.title}</h2>
        {attentionCount > 0 ? (
          <Link href={notAssessed?.href ?? group.viewAll} className={styles.pill}>Requires attention <b>{attentionCount}</b><ArrowRight aria-hidden="true" size={14} /></Link>
        ) : (
          <Link href={group.viewAll} className={styles.viewAll}>View all <ArrowRight aria-hidden="true" size={14} /></Link>
        )}
      </header>
      <div className={styles.stats}>
        {group.stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className={styles.stat} title={stat.detail} aria-label={stat.label + ': ' + stat.value + '. ' + stat.detail}>
            <span className={styles.statLabel}>{stat.label}</span>
            <span className={`${styles.statValue} ${stat.tone ? styles[`tone-${stat.tone}`] : ''}`}>{stat.value}</span>
            <span className={`${styles.statIcon} ${stat.tone ? styles[`bg-${stat.tone}`] : ''}`}>{stat.icon}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
