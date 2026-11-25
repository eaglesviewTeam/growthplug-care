'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bell, ChevronDown } from 'lucide-react';
import type { NotificationView } from '@growthplug-care/shared-types';
import { Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { EmptyInbox } from '../../../components/notifications/EmptyInbox';
import { NotificationsHero } from '../../../components/notifications/NotificationsHero';
import styles from '../../../components/notifications/Notifications.module.css';
import { NOTIFICATION_CATEGORY_CHIPS } from '../../../constants/notifications';
import { services } from '../../../lib/api';

/** Everything plus the first few kinds sit in the row; the rest open under "More". */
const VISIBLE_TABS = 5;

export default function NotificationsPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<Record<string, string>>({ status: '', category: '' });
  const [showMore, setShowMore] = useState(false);
  const list = usePaginatedList<NotificationView>((query) => services.notifications.list(query), filters);
  const category = filters['category'] ?? '';
  const mainTabs = NOTIFICATION_CATEGORY_CHIPS.slice(0, VISIBLE_TABS);
  const moreTabs = NOTIFICATION_CATEGORY_CHIPS.slice(VISIBLE_TABS);

  async function open(notification: NotificationView) {
    if (!notification.readAt) await services.notifications.read(notification.id).catch(() => undefined);
    if (notification.link) router.push(notification.link);
    else list.reload();
  }

  async function readAll() {
    await services.notifications.readAll();
    list.reload();
  }

  const tab = (chip: { value: string; label: string }) => (
    <button key={chip.value} type="button" className={styles.tab} aria-pressed={category === chip.value} onClick={() => setFilters({ ...filters, category: chip.value })}>
      {chip.label}
      {category === chip.value && !list.loading ? <span className={styles.count} aria-label={`${list.totalItems} messages`}>{list.totalItems}</span> : null}
    </button>
  );

  return (
    <>
      <NotificationsHero
        actions={<>
          <button type="button" className="btn" onClick={() => setFilters({ ...filters, status: filters['status'] ? '' : 'UNREAD' })}>{filters['status'] ? 'Show all' : 'Only unread'}</button>
          <button type="button" className="btn" onClick={readAll}>Mark all as read</button>
          <Link href="/notification-settings/" className="btn">Settings</Link>
        </>}
      />
      <div className={styles.tabs} role="group" aria-label="Filter by kind of message">
        {mainTabs.map(tab)}
        {moreTabs.length ? (
          <button type="button" className={styles.tab} aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>More <ChevronDown aria-hidden="true" size={16} /></button>
        ) : null}
        <button type="button" className={styles.clear} onClick={readAll}>Clear all</button>
      </div>
      {showMore ? <div className={styles.more} role="group" aria-label="More kinds of message">{moreTabs.map(tab)}</div> : null}
      <div className={styles.panel}>
        {!list.rows.length && !list.loading ? <EmptyInbox onRefresh={list.reload} filtered={Boolean(category || filters['status'])} /> : null}
        <ul className={styles.list}>
          {list.rows.map((notification) => (
            <li key={notification.id} className={`${styles.item} ${notification.readAt ? '' : styles.unread}`}>
              <span className={styles.itemIcon}><Bell aria-hidden="true" size={19} /></span>
              <button type="button" className={styles.itemBody} onClick={() => open(notification)}>
                <span className={styles.itemTitle}>{notification.title}</span>
                {notification.body ? <span className={styles.itemText}>{notification.body}</span> : null}
              </button>
              {!notification.readAt ? <span className="badge b">New</span> : null}
              <time className={styles.when}>{formatDateTime(notification.createdAt)}</time>
            </li>
          ))}
        </ul>
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}
