'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { RoomHistoryView } from '@growthplug-care/shared-types';
import { SideSlider, formatDate, formatDateTime } from '@growthplug-care/shared-ui';
import { ROOM_CHANGE_LABELS } from '../../constants/residents';
import type { RoomHistoryPanelProps } from '../../interfaces/room-cards.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Who has lived in a room and for how long, and every recorded change to it. */
export function RoomHistoryPanel({ room, onClose }: RoomHistoryPanelProps) {
  const [history, setHistory] = useState<RoomHistoryView | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    services.residents.roomHistory(room.id).then(setHistory).catch((failure) => setError(messageOf(failure)));
  }, [room.id]);

  return (
    <SideSlider title={`Room ${room.name}: history`} open onClose={onClose}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!history && !error ? <p className="muted">Loading…</p> : null}
      {history ? (
        <>
          <h4>Who has lived here</h4>
          {history.stays.length ? history.stays.map((stay) => (
            <p key={`${stay.residentId}${stay.from}`} className="small-text">
              <Link href={`/residents/detail/?id=${stay.residentId}`}><strong>{stay.displayName}</strong></Link> · {formatDate(stay.from)} to {stay.to ? formatDate(stay.to) : 'now'} · {stay.days} day{stay.days === 1 ? '' : 's'}{stay.reason ? ` · ${stay.reason}` : ''}
            </p>
          )) : <p className="muted small-text">Nobody has been recorded in this room yet.</p>}
          <h4>Changes to the room</h4>
          {history.changes.length ? history.changes.map((change) => <p key={`${change.action}${change.at}`} className="small-text">{ROOM_CHANGE_LABELS[change.action] ?? change.action} · {change.byName} · {formatDateTime(change.at)}</p>) : <p className="muted small-text">No changes recorded.</p>}
          <p className="muted small-text">Maintenance and audit visits are not recorded against rooms yet, so they are not listed here.</p>
        </>
      ) : null}
    </SideSlider>
  );
}
