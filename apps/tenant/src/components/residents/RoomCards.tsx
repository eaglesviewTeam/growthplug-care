import Link from 'next/link';
import { StatusFrom } from '@growthplug-care/shared-ui';
import type { RoomCardsProps } from '../../interfaces/room-cards.interface';
import { ROOM_STATUS_TONES } from '../../constants/residents';
import { ResidentAvatar } from './ResidentAvatar';

/** Rooms as cards: the room, how full it is, and a photo of each person who lives there. */
export function RoomCards({ rows, loading, canManage, onEdit, onHistory }: RoomCardsProps) {
  if (loading) return <div className="card empty" style={{ margin: '1rem' }}>Loading rooms…</div>;
  if (!rows.length) return <div className="card empty" style={{ margin: '1rem' }}><strong>No rooms to show</strong></div>;
  return (
    <div className="resident-cards">
      {rows.map((row) => (
        <div key={row.id} className="resident-card" style={{ cursor: 'default' }}>
          <span className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="cell-title">Room {row.name}</span>
            <StatusFrom map={ROOM_STATUS_TONES} value={row.status} />
          </span>
          <span className="cell-sub">{row.careHomeName}{row.floor ? ` · ${row.floor}` : ''} · {row.roomType} · {row.occupants.length} of {row.capacity} bed{row.capacity === 1 ? '' : 's'} used</span>
          {row.occupants.length ? row.occupants.map((occupant) => (
            <Link key={occupant.residentId} href={`/residents/detail/?id=${occupant.residentId}`} className="row" style={{ gap: '.6rem' }}>
              <ResidentAvatar name={occupant.displayName} photoEvidenceId={occupant.photoEvidenceId ?? null} size={44} />
              <strong>{occupant.displayName}</strong>
            </Link>
          )) : <span className="muted">Empty</span>}
          {row.reservedFor.map((held) => <span key={held.residentId} className="cell-sub">Held for <Link href={`/residents/detail/?id=${held.residentId}`}>{held.displayName}</Link></span>)}
          <span className="row" style={{ gap: '.4rem' }}>
            <button type="button" className="btn small" onClick={() => onHistory(row)}>History</button>
            {canManage ? <button type="button" className="btn small" onClick={() => onEdit(row)}>Edit</button> : null}
          </span>
        </div>
      ))}
    </div>
  );
}
