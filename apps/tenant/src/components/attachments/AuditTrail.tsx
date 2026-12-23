'use client';

import { useEffect, useState } from 'react';
import type { AuditTrailEntry } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { Paged } from '../Paged';
import { services } from '../../lib/api';

/** Who changed what and when on a record. Reloads when `refreshKey` changes, such as after an edit. */
export function AuditTrail({ entityType, entityId, refreshKey = 0, defaultOpen = true }: { entityType: string; entityId: string; refreshKey?: number; defaultOpen?: boolean }) {
  const [entries, setEntries] = useState<AuditTrailEntry[] | null>(null);
  useEffect(() => {
    services.followUp.trail({ entityType, entityId }).then(setEntries).catch(() => setEntries([]));
  }, [entityType, entityId, refreshKey]);
  return (
    <details className="card" open={defaultOpen}>
      <summary><strong>Audit trail</strong></summary>
      {entries === null ? <div className="skeleton" style={{ height: 44, marginTop: '.6rem' }} /> : !entries.length ? <p className="muted small-text">No changes recorded yet.</p> : (
        <Paged items={entries}>{(page) => (
        <ul className="timeline">
          {page.map((entry) => (
            <li key={entry.id}>
              <div className="grow">
                <div>{entry.summary}</div>
                <div className="cell-sub">{entry.actorName} · {formatDate(entry.at)} {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                {entry.changes.length ? <ul className="small-text" style={{ margin: '.3rem 0 0', paddingLeft: '1.1rem' }}>{entry.changes.map((change) => <li key={change.field}>{change.field}: <span className="muted">{change.from ?? '—'}</span> → {change.to ?? '—'}</li>)}</ul> : null}
              </div>
            </li>
          ))}
        </ul>
        )}</Paged>
      )}
    </details>
  );
}
