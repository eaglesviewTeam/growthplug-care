'use client';

import type { ResidentAccessEntryView } from '@growthplug-care/shared-types';
import { Paginator, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

/** Who opened or changed this record and when. Shown to managers only. */
export function AccessHistoryCard({ residentId }: { residentId: string }) {
  const list = usePaginatedList<ResidentAccessEntryView>((query) => services.residents.accessHistory(residentId, query), {});
  return (
    <div className="card">
      <h3>Who has looked at this record</h3>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <p className="muted" style={{ marginBottom: 0 }}>No activity yet.</p> : null}
      <ul className="timeline">
        {list.rows.map((entry) => (
          <li key={entry.id}>
            <time>{formatDateTime(entry.createdAt)}</time>
            <div><strong>{entry.userName}</strong> · {entry.action.toLowerCase().replace(/_/g, ' ')}{entry.detail ? <div className="cell-sub">{entry.detail}</div> : null}</div>
          </li>
        ))}
      </ul>
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
    </div>
  );
}
