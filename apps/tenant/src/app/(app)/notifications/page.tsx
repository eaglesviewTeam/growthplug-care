'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { NotificationView } from '@growthplug-care/shared-types';
import { PageHeader, Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { NOTIFICATION_CATEGORY_CHIPS } from '../../../constants/notifications';
import { services } from '../../../lib/api';

export default function NotificationsPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<Record<string, string>>({ status: '', category: '' });
  const list = usePaginatedList<NotificationView>((query) => services.notifications.list(query), filters);

  async function open(notification: NotificationView) {
    if (!notification.readAt) await services.notifications.read(notification.id).catch(() => undefined);
    if (notification.link) router.push(notification.link);
    else list.reload();
  }

  async function readAll() {
    await services.notifications.readAll();
    list.reload();
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Messages for you. They never include private case details."
        actions={<><button type="button" className="btn" onClick={() => setFilters({ ...filters, status: filters['status'] ? '' : 'UNREAD' })}>{filters['status'] ? 'Show all' : 'Only unread'}</button><button type="button" className="btn" onClick={readAll}>Mark all as read</button><Link href="/notification-settings/" className="btn">Settings</Link></>}
      />
      <div className="row" role="group" aria-label="Filter by kind of message" style={{ flexWrap: 'wrap', gap: '.5rem', marginBottom: '1rem' }}>
        {NOTIFICATION_CATEGORY_CHIPS.map((chip) => (
          <button key={chip.value} type="button" className={`btn small${(filters['category'] ?? '') === chip.value ? ' primary' : ''}`} aria-pressed={(filters['category'] ?? '') === chip.value} style={{ minHeight: 44 }} onClick={() => setFilters({ ...filters, category: chip.value })}>{chip.label}</button>
        ))}
      </div>
      <div className="card flush">
        {!list.rows.length && !list.loading ? <div className="empty"><strong>No notifications</strong></div> : null}
        <ul className="timeline" style={{ padding: '0 1.1rem' }}>
          {list.rows.map((notification) => (
            <li key={notification.id}>
              <time>{formatDateTime(notification.createdAt)}</time>
              <button type="button" className="btn ghost" style={{ textAlign: 'left', justifyContent: 'flex-start', flex: 1, fontWeight: notification.readAt ? 400 : 700 }} onClick={() => open(notification)}>
                <span>{notification.title}{notification.body ? <span className="cell-sub" style={{ display: 'block', fontWeight: 400 }}>{notification.body}</span> : null}</span>
              </button>
              {!notification.readAt ? <span className="badge b">New</span> : null}
            </li>
          ))}
        </ul>
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
    </>
  );
}
