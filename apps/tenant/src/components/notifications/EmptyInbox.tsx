import { RefreshCw } from 'lucide-react';
import styles from './Notifications.module.css';

export function EmptyInbox({ onRefresh, filtered }: { onRefresh: () => void; filtered: boolean }) {
  return (
    <div className={styles.empty}>
      <svg className={styles.emptyArt} viewBox="0 0 160 120" aria-hidden="true" focusable="false">
        <path className={styles.emptyHill} d="M14 96c0-44 28-80 66-80s66 36 66 80H14Z" />
        <rect className={styles.paper} x="52" y="34" width="52" height="46" rx="6" />
        <path className={styles.line} d="M60 46h30M60 56h24" />
        <path className={styles.tray} d="M36 70h26l4 10h28l4-10h26v34a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6V70Z" />
        <path className={styles.spark} d="M120 20l8 8M108 14v8" />
      </svg>
      <h2>{filtered ? 'Nothing here' : 'No notifications yet'}</h2>
      <p>{filtered ? 'Nothing matches this filter. Try Everything.' : 'You are all caught up. New notifications will appear here.'}</p>
      <button type="button" className="btn primary" onClick={onRefresh}><RefreshCw aria-hidden="true" size={18} /> Refresh</button>
    </div>
  );
}
