'use client';

import { useState } from 'react';
import type { ResidentAccessEntryView } from '@growthplug-care/shared-types';
import { Paginator, SelectField, formatDateTime, usePaginatedList } from '@growthplug-care/shared-ui';
import { ACCESS_HISTORY_VIEWS } from '../../constants/residents';
import { services } from '../../lib/api';

/** Who opened or changed this record and when. Shown to managers only. */
export function AccessHistoryCard({ residentId }: { residentId: string }) {
  const [show, setShow] = useState('changes');
  const list = usePaginatedList<ResidentAccessEntryView>((query) => services.residents.accessHistory(residentId, query), { show });
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>{show === 'all' ? 'Who has looked at this record' : 'Changes to this record'}</h3>
        <SelectField label="Show" value={show} onChange={setShow} options={ACCESS_HISTORY_VIEWS} />
      </div>
      {list.error ? <div className="alert r" role="alert">{list.error}</div> : null}
      {!list.loading && !list.rows.length ? <p className="muted" style={{ marginBottom: 0 }}>{show === 'all' ? 'No activity yet.' : 'No changes yet. Choose “Every time it was opened” to see who has looked.'}</p> : null}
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
