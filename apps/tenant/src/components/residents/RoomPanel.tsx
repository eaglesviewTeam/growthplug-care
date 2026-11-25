'use client';

import { useState } from 'react';
import type { RoomView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_ROOM_FORM, ROOM_TYPE_OPTIONS } from '../../constants/residents';
import type { RoomForm } from '../../interfaces/resident.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

/** Adds a room or changes one. A room's status follows who lives in it; only "out of service" is chosen by hand. */
export function RoomPanel({ room, onClose, onSaved }: { room?: RoomView; onClose: () => void; onSaved: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState<RoomForm>(room ? { careHomeId: room.careHomeId, name: room.name, floor: room.floor ?? '', roomType: room.roomType, capacity: String(room.capacity), status: room.status === 'OUT_OF_SERVICE' ? 'OUT_OF_SERVICE' : 'AVAILABLE', notes: room.notes ?? '' } : { ...EMPTY_ROOM_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : '') });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof RoomForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!room && !form.careHomeId) return toast('Choose the care home.', 'error');
    if (!form.name.trim()) return toast('Give the room a name or number.', 'error');
    const capacity = Number(form.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 6) return toast('Beds must be between 1 and 6.', 'error');
    setBusy(true);
    try {
      const body = { name: form.name.trim(), floor: form.floor.trim(), roomType: form.roomType, capacity, notes: form.notes.trim() };
      if (room) await services.residents.updateRoom(room.id, { ...body, status: form.status || undefined });
      else await services.residents.createRoom({ ...body, careHomeId: form.careHomeId });
      toast('Room saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={room ? `Room ${room.name}` : 'Add a room'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save room'}</button></>}>
      {!room ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required /> : null}
      <div className="form-grid">
        <TextField label="Name or number" value={form.name} onChange={set('name')} required autoComplete="off" />
        <TextField label="Floor" value={form.floor} onChange={set('floor')} />
      </div>
      <div className="form-grid">
        <SelectField label="Kind of room" value={form.roomType} onChange={set('roomType')} options={ROOM_TYPE_OPTIONS} />
        <TextField label="Beds" type="number" value={form.capacity} onChange={set('capacity')} />
      </div>
      {room ? (
        <SelectField label="Use of the room" value={form.status} onChange={set('status')} options={[{ value: 'AVAILABLE', label: 'In use as normal' }, { value: 'OUT_OF_SERVICE', label: 'Out of service (repairs or closed)' }]} hint="Occupied and reserved are worked out from who is in the room." />
      ) : null}
      <TextAreaField label="Notes" value={form.notes} onChange={set('notes')} rows={2} />
    </SideSlider>
  );
}
