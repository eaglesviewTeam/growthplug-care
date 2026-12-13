'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { ROOM_STATUSES, ROOM_STATUS_LABELS, type OccupancyRow, type RoomView } from '@growthplug-care/shared-types';
import { ConfirmDialog, DataTable, ListToolbar, PageHeader, Paginator, StatusFrom, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { OccupancyByHome, OccupancyStrip } from '../../../../components/residents/OccupancyStrip';
import { BulkRoomsPanel } from '../../../../components/residents/BulkRoomsPanel';
import { RoomCards } from '../../../../components/residents/RoomCards';
import { RoomHistoryPanel } from '../../../../components/residents/RoomHistoryPanel';
import { RoomPanel } from '../../../../components/residents/RoomPanel';
import { ROOM_STATUS_TONES } from '../../../../constants/residents';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

const ROOM_STATUS_OPTIONS = ROOM_STATUSES.map((value) => ({ value, label: ROOM_STATUS_LABELS[value] }));

function RoomsView() {
  const careHomeContext = useCareHomeStore((state) => state.careHomeId);
  const canView = usePermission('resident:view');
  const canManage = usePermission('resident:assign');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', roomStatus: '', careHomeId: careHomeContext });
  const [occupancy, setOccupancy] = useState<OccupancyRow[]>([]);
  const [editing, setEditing] = useState<RoomView | 'new' | null>(null);
  const [bulk, setBulk] = useState(false);
  const [history, setHistory] = useState<RoomView | null>(null);
  const [view, setView] = useState<'list' | 'cards' | 'homes'>('list');
  const [removing, setRemoving] = useState<RoomView | null>(null);
  const list = usePaginatedList<RoomView>((query) => services.residents.rooms(query), filters);

  const reloadAll = () => {
    list.reload();
    services.residents.occupancy(careHomeContext ? { careHomeId: careHomeContext } : undefined).then(setOccupancy).catch(() => undefined);
  };
  useEffect(() => {
    if (canView) services.residents.occupancy(careHomeContext ? { careHomeId: careHomeContext } : undefined).then(setOccupancy).catch(() => undefined);
  }, [canView, careHomeContext]);

  async function remove() {
    if (!removing) return;
    try {
      await services.residents.removeRoom(removing.id);
      toast('Room removed.');
      setRemoving(null);
      reloadAll();
    } catch (error) {
      toast(messageOf(error), 'error');
      setRemoving(null);
    }
  }

  if (!canView) return <div className="card empty"><strong>You do not have access to rooms.</strong></div>;
  return (
    <>
      <PageHeader
        title="Rooms and beds"
        subtitle="Who is in which room, and which beds are free. A room's status follows from who lives in it."
        actions={<><Link href="/residents/manage/" className="btn">Manage residents</Link>{canManage ? <button type="button" className="btn" onClick={() => setBulk(true)}>Add many rooms</button> : null}{canManage ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Add a room</button> : null}</>}
      />
      <OccupancyStrip rows={occupancy} showHomes={false} />
      <div className="seg" role="group" aria-label="How to show rooms">
        <button type="button" className={view === 'list' ? 'on' : undefined} onClick={() => setView('list')}>List</button>
        <button type="button" className={view === 'cards' ? 'on' : undefined} onClick={() => setView('cards')}>Cards</button>
        {!careHomeContext && occupancy.length > 1 ? <button type="button" className={view === 'homes' ? 'on' : undefined} onClick={() => setView('homes')}>By home</button> : null}
      </div>
      {view === 'homes' && !careHomeContext ? <OccupancyByHome rows={occupancy} /> : null}
      {view !== 'homes' || careHomeContext ? <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search by room name or floor…" filters={[{ key: 'roomStatus', label: 'room states', options: ROOM_STATUS_OPTIONS }]} />
        {list.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{list.error}</div> : null}
        {view === 'cards' ? <RoomCards rows={list.rows} loading={list.loading} canManage={canManage} onEdit={setEditing} onHistory={setHistory} /> : <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No rooms yet"
          emptyHint={canManage ? 'Use “Add a room” to set up the home.' : undefined}
          columns={[
            { key: 'room', header: 'Room', render: (row) => <><div className="cell-title">Room {row.name}</div><div className="cell-sub">{row.careHomeName}{row.floor ? ` · ${row.floor}` : ''} · {row.roomType} · {row.capacity} bed{row.capacity === 1 ? '' : 's'}</div></> },
            { key: 'status', header: 'State', render: (row) => <StatusFrom map={ROOM_STATUS_TONES} value={row.status} /> },
            {
              key: 'who',
              header: 'Who is there',
              render: (row) => (
                <div>
                  {row.occupants.length ? row.occupants.map((occupant) => <div key={occupant.residentId}><Link href={`/residents/detail/?id=${occupant.residentId}`}>{occupant.displayName}</Link></div>) : <span className="muted">Empty</span>}
                  {row.reservedFor.map((held) => <div key={held.residentId} className="cell-sub">Held for <Link href={`/residents/detail/?id=${held.residentId}`}>{held.displayName}</Link></div>)}
                </div>
              ),
            },
            { key: 'actions', header: '', render: (row) => <div className="row"><button type="button" className="btn small" onClick={() => setHistory(row)}>History</button>{canManage ? <><button type="button" className="btn small" onClick={() => setEditing(row)}>Edit</button><button type="button" className="btn small" disabled={row.occupants.length + row.reservedFor.length > 0} onClick={() => setRemoving(row)}>Remove</button></> : null}</div> },
          ]}
        />}
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div> : null}
      {editing ? <RoomPanel room={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={reloadAll} /> : null}
      {history ? <RoomHistoryPanel room={history} onClose={() => setHistory(null)} /> : null}
      {bulk ? <BulkRoomsPanel onClose={() => setBulk(false)} onSaved={reloadAll} /> : null}
      <ConfirmDialog open={!!removing} title="Remove this room?" message={removing ? `Room ${removing.name} will no longer be listed. Its history is kept.` : ''} confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={null}>
      <RoomsView />
    </Suspense>
  );
}
