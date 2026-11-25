'use client';

import { useEffect, useState } from 'react';
import type { Paginated, SafeguardingAccessEntryView } from '@growthplug-care/shared-types';
import { formatDateTime, humanise } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

/** Who has opened or changed this case. Reading this list is not itself recorded. */
export function AccessHistoryPanel({ caseId, refreshKey }: { caseId: string; refreshKey: number }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<SafeguardingAccessEntryView> | null>(null);

  useEffect(() => {
    services.safeguarding.accessHistory(caseId, { page, limit: 20 }).then(setResult).catch(() => setResult(null));
  }, [caseId, page, refreshKey]);

  if (!result) return <div className="skeleton" style={{ height: 60 }} />;
  return (
    <div className="card">
      <h3>Who has accessed this case</h3>
      <ul className="timeline">
        {result.data.map((entry) => (
          <li key={entry.id}>
            <time>{formatDateTime(entry.createdAt)}</time>
            <div><strong>{entry.userName}</strong> · {humanise(entry.action)}{entry.detail ? <div className="cell-sub">{entry.detail}</div> : null}</div>
          </li>
        ))}
      </ul>
      {result.meta.totalPages > 1 ? (
        <div className="row between">
          <button type="button" className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</button>
          <span className="muted small-text">Page {page} of {result.meta.totalPages}</span>
          <button type="button" className="btn small" disabled={page >= result.meta.totalPages} onClick={() => setPage(page + 1)}>Older</button>
        </div>
      ) : null}
    </div>
  );
}
