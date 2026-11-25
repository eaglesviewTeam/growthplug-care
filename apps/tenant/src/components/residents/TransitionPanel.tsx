'use client';

import { useEffect, useState } from 'react';
import type { ResidentDetail, ResidentStatus, RoomView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_TRANSITION_FORM, RETURN_BUTTON_LABEL, TRANSITION_COPY } from '../../constants/residents';
import type { TransitionForm } from '../../interfaces/resident.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { ReadinessChecklist } from './ReadinessChecklist';

interface TransitionPanelProps {
  resident: ResidentDetail;
  target: ResidentStatus;
  onClose: () => void;
  onDone: (resident: ResidentDetail) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Rooms with a bed this person could have: in service, not full, and not held for someone else. */
export function roomsFor(resident: ResidentDetail, rooms: RoomView[]): RoomView[] {
  return rooms.filter((room) => room.status !== 'OUT_OF_SERVICE' && room.occupants.filter((occupant) => occupant.residentId !== resident.id).length < room.capacity && (room.reservedFor.length === 0 || room.reservedFor.every((held) => held.residentId === resident.id)));
}

export const roomOptions = (rooms: RoomView[]) => rooms.map((room) => ({ value: room.id, label: `Room ${room.name}${room.floor ? ` · ${room.floor}` : ''} · ${room.roomType}` }));

/** One panel for every change of status. It asks only what that change needs, and the server checks it again. */
export function TransitionPanel({ resident, target, onClose, onDone }: TransitionPanelProps) {
  const copy = TRANSITION_COPY[target];
  const isReturn = target === 'ADMITTED' && resident.status !== 'OFFERED';
  const isAdmit = target === 'ADMITTED' && !isReturn;
  const asksForRoom = isAdmit || (target === 'OFFERED' && resident.permissions.canAssign);
  const [form, setForm] = useState<TransitionForm>({ ...EMPTY_TRANSITION_FORM, date: copy.dateLabel ? today() : '', roomId: resident.roomId ?? '' });
  const [rooms, setRooms] = useState<RoomView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof TransitionForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const blocked = isAdmit && !resident.readiness.ready && !resident.permissions.canClose;
  const needsOverride = isAdmit && !resident.readiness.ready && resident.permissions.canClose;

  useEffect(() => {
    if (!asksForRoom) return;
    services.residents.rooms({ careHomeId: resident.careHomeId, limit: 100 }).then((result) => setRooms(roomsFor(resident, result.data))).catch(() => undefined);
  }, [asksForRoom, resident]);

  async function save() {
    setError('');
    if (copy.reasonRequired && form.reason.trim().length < 3) return setError(`${copy.reasonLabel ?? 'A reason'} is required.`);
    if (copy.dateLabel && !isReturn && !form.date) return setError(`${copy.dateLabel} is required.`);
    if (isAdmit && !form.roomId) return setError('Choose a room.');
    if (needsOverride && form.overrideReason.trim().length < 10) return setError('Give a reason of at least 10 characters to admit before the checks are complete.');
    setBusy(true);
    try {
      const saved = await services.residents.transition(resident.id, {
        status: target,
        reason: form.reason.trim() || undefined,
        date: form.date && !isReturn ? new Date(`${form.date}T12:00:00Z`).toISOString() : undefined,
        roomId: form.roomId || undefined,
        overrideReason: needsOverride ? form.overrideReason.trim() : undefined,
      });
      toast('Saved.');
      onDone(saved);
      onClose();
    } catch (problem) {
      setError(messageOf(problem));
      toast(messageOf(problem), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={isReturn ? RETURN_BUTTON_LABEL : copy.title}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className={`btn ${copy.tone}`} onClick={save} disabled={busy || blocked}>{busy ? 'Saving…' : isReturn ? 'Record return' : copy.button}</button></>}
    >
      {isReturn ? <p className="muted">They go back to the room they had.</p> : copy.intro ? <p className="muted">{copy.intro}</p> : null}
      {isAdmit ? (
        <>
          <h4>Before admission</h4>
          <ReadinessChecklist readiness={resident.readiness} />
          {blocked ? <div className="alert a" role="status" style={{ marginTop: '1rem' }}>These checks must be done first. A manager who can close records can admit with a reason.</div> : null}
          {needsOverride ? <TextAreaField label="Why admit before the checks are done?" value={form.overrideReason} onChange={set('overrideReason')} rows={3} hint="This is recorded and the other managers are told." required /> : null}
        </>
      ) : null}
      {asksForRoom ? <SelectField label={isAdmit ? 'Room' : 'Hold a room (optional)'} value={form.roomId} onChange={set('roomId')} options={roomOptions(rooms)} placeholder={isAdmit ? 'Choose a room' : 'No room yet'} required={isAdmit} /> : null}
      {copy.dateLabel && !isReturn ? <TextField label={copy.dateLabel} type="date" value={form.date} onChange={set('date')} required /> : null}
      {copy.reasonLabel ? <TextAreaField label={copy.reasonLabel} value={form.reason} onChange={set('reason')} rows={3} required={copy.reasonRequired} /> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
    </SideSlider>
  );
}
