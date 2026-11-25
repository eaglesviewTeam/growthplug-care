'use client';

import { useEffect, useState } from 'react';
import type { ResidentDetail, RoomView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { roomOptions, roomsFor } from './TransitionPanel';

/** Moves a resident to another room in the same home. The reason is kept with the room history. */
export function MoveRoomPanel({ resident, onClose, onDone }: { resident: ResidentDetail; onClose: () => void; onDone: (resident: ResidentDetail) => void }) {
  const [rooms, setRooms] = useState<RoomView[]>([]);
  const [roomId, setRoomId] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.residents.rooms({ careHomeId: resident.careHomeId, limit: 100 }).then((result) => setRooms(roomsFor(resident, result.data).filter((room) => room.id !== resident.roomId))).catch(() => undefined);
  }, [resident]);

  async function save() {
    if (!roomId) return toast('Choose a room.', 'error');
    if (reason.trim().length < 3) return toast('Say why they are moving.', 'error');
    setBusy(true);
    try {
      onDone(await services.residents.move(resident.id, { roomId, reason: reason.trim() }));
      toast('Room changed.');
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Move to another room"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Move'}</button></>}
    >
      <p className="muted">Currently in {resident.roomName ? `room ${resident.roomName}` : 'no room'}. The old room is freed.</p>
      <SelectField label="New room" value={roomId} onChange={setRoomId} options={roomOptions(rooms)} placeholder="Choose a room" required />
      <TextAreaField label="Why are they moving?" value={reason} onChange={setReason} rows={3} required />
    </SideSlider>
  );
}
