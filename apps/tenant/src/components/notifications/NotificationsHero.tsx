import type { ReactNode } from 'react';
import styles from './Notifications.module.css';

export function NotificationsHero({ actions }: { actions: ReactNode }) {
  return (
    <section className={styles.hero} aria-labelledby="notifications-title">
      <svg className={styles.art} viewBox="0 0 120 110" aria-hidden="true" focusable="false">
        <path className={styles.ring} d="M14 44c-4-10-4-20 0-30M26 40c-3-7-3-14 0-22M106 44c4-10 4-20 0-30M94 40c3-7 3-14 0-22" />
        <path className={styles.bell} d="M60 14c-18 0-30 13-30 32v22l-8 10v4h76v-4l-8-10V46c0-19-12-32-30-32Z" />
        <path className={styles.bellTop} d="M42 40c3-12 12-18 22-18-9 3-15 10-17 20l-5-2Z" />
        <circle className={styles.bell} cx="60" cy="96" r="9" />
        <circle className={styles.badge} cx="90" cy="82" r="15" />
        <path className={styles.badgeMark} d="M87.5 71h5l-1 14h-3zM90 90a2.6 2.6 0 1 1 0 5.200 2.6 2.6 0 0 1 0-5.200Z" />
      </svg>
      <div className={styles.copy}>
        <h1 id="notifications-title">Notifications</h1>
        <p>Messages for you. They never include private case details.</p>
      </div>
      <div className={styles.actions}>{actions}</div>
    </section>
  );
}
