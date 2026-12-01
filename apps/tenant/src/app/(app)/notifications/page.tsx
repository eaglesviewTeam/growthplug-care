'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, ChevronDown, Settings } from 'lucide-react';
import type { NotificationCategory, NotificationView } from '@growthplug-care/shared-types';
import { Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { EmptyInbox } from '../../../components/notifications/EmptyInbox';
import { NotificationsHero } from '../../../components/notifications/NotificationsHero';
import styles from '../../../components/notifications/Notifications.module.css';
import {
  NOTIFICATION_COUNT_FILTERS,
  NOTIFICATION_FEATURED_FILTERS,
  NOTIFICATION_MAIN_TABS,
  NOTIFICATION_MORE_FILTERS,
} from '../../../constants/notifications';
import { services } from '../../../lib/api';
import { useCareHomeStore } from '../../../store/care-home.store';

type NotificationCounts = Record<string, number>;

export default function NotificationsPage() {
  const router = useRouter();
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [filters, setFilters] = useState<Record<string, string>>({ status: '', category: '' });
  const [showMore, setShowMore] = useState(false);
  const [counts, setCounts] = useState<NotificationCounts>({});
  // The care home chosen at the top of the page narrows the list and its counts.
  const list = usePaginatedList<NotificationView>((query) => services.notifications.list(query), { ...filters, careHomeId });
  const category = filters['category'] ?? '';

  useEffect(() => {
    let current = true;
    Promise.all(NOTIFICATION_COUNT_FILTERS.map(async (value) => {
      const result = await services.notifications.list({ page: 1, limit: 1, ...(careHomeId ? { careHomeId } : {}), ...(value ? { category: value } : {}) });
      return [value || 'all', result.meta.totalItems] as const;
    })).then((results) => {
      if (current) setCounts(Object.fromEntries(results));
    }).catch(() => undefined);
    return () => { current = false; };
  }, [careHomeId]);

  function selectCategory(value: NotificationCategory | '') {
    setFilters((previous) => ({ ...previous, category: value }));
  }

  async function open(notification: NotificationView) {
    if (!notification.readAt) await services.notifications.read(notification.id).catch(() => undefined);
    if (notification.link) router.push(notification.link);
    else list.reload();
  }

  async function markAllRead() {
    await services.notifications.readAll(careHomeId || undefined);
    list.reload();
  }

  function tab(chip: { value: NotificationCategory | ''; label: string }) {
    const count = counts[chip.value || 'all'];
    return (
      <button key={chip.value} type="button" className={styles.tab} aria-pressed={category === chip.value} onClick={() => selectCategory(chip.value)}>
        {chip.label}
        <span className={styles.count} aria-label={(count ?? 0) + ' messages'}>{count ?? 0}</span>
      </button>
    );
  }

  return (
    <>
      <NotificationsHero
        actions={
          <div className={styles.quickFilters} role="group" aria-label="Quick notification filters">
            {NOTIFICATION_FEATURED_FILTERS.map((filter) => (
              <button key={filter.value} type="button" className={styles.quickFilter} aria-pressed={category === filter.value} onClick={() => selectCategory(filter.value)}>
                {filter.label}
              </button>
            ))}
            <div className={styles.moreWrap}>
              <button type="button" className={styles.quickFilter} aria-expanded={showMore} onClick={() => setShowMore((value) => !value)}>
                More <ChevronDown aria-hidden="true" size={16} />
              </button>
              {showMore ? (
                <div className={styles.moreMenu} role="group" aria-label="More notification filters">
                  {NOTIFICATION_MORE_FILTERS.map((filter) => (
                    <button key={filter.value} type="button" aria-pressed={category === filter.value} onClick={() => selectCategory(filter.value)}>
                      {filter.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setFilters((previous) => ({ ...previous, status: previous.status ? '' : 'UNREAD' }))}>
                    {filters.status ? 'Show everything' : 'Only unread'}
                  </button>
                  <Link href="/notification-settings/"><Settings aria-hidden="true" size={15} /> Settings</Link>
                  <button type="button" onClick={markAllRead}>Mark all as read</button>
                </div>
              ) : null}
            </div>
          </div>
        }
      />
      <div className={styles.tabs} role="group" aria-label="Filter by kind of message">
        {NOTIFICATION_MAIN_TABS.map(tab)}
        <button type="button" className={styles.clear} onClick={markAllRead}>Clear all</button>
      </div>
      <section className={styles.panel} aria-label="Your notifications">
        {!list.rows.length && !list.loading ? <EmptyInbox onRefresh={list.reload} filtered={Boolean(category || filters.status)} /> : null}
        <ul className={styles.list}>
          {list.rows.map((notification) => (
            <li key={notification.id} className={styles.item + (notification.readAt ? '' : ' ' + styles.unread)}>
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
      </section>
    </>
  );
}
