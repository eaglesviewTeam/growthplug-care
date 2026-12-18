'use client';

import { useEffect, useState } from 'react';
import type { MissedDrillRow } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

/** For each drill, the staff who were expected at its latest session and missed it, so they can be caught up. */
export function MissedDrillsTab({ reloadKey }: { reloadKey: number }) {
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [rows, setRows] = useState<MissedDrillRow[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setRows(null);
    services.continuity.missedDrills(careHomeId ? { careHomeId } : undefined).then(setRows).catch((caught) => setError(messageOf(caught)));
  }, [careHomeId, reloadKey]);

  if (error) return <div className="alert r" role="alert">{error}</div>;
  if (rows === null) return <div className="skeleton" style={{ height: 120 }} />;
  if (!rows.length) return <div className="card empty"><strong>Nobody missed the latest drill.</strong><div className="muted">Only drills recorded with names are listed here.</div></div>;

  return (
    <div className="stack">
      {rows.map((row) => (
        <div key={row.checkId} className="card">
          <div className="row between" style={{ flexWrap: 'wrap' }}>
            <div><h3 style={{ margin: 0 }}>{row.title}</h3><div className="cell-sub">{row.careHomeName} · done {formatDate(row.performedAt)} · {row.attendedCount} took part</div></div>
            <span className="badge r">{row.absent.length} missed it</span>
          </div>
          <ul style={{ margin: '.8rem 0 0', paddingLeft: '1.2rem' }}>
            {row.absent.map((person) => <li key={person.id}>{person.name}{person.jobTitle ? <span className="muted"> · {person.jobTitle}</span> : null}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}
