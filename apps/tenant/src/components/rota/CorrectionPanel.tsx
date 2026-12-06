'use client';

import { useState } from 'react';
import { SideSlider, TextAreaField, TextField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { CorrectionPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { toLocalInput } from '../../lib/clocking';
import { messageOf } from '../../lib/validation';

/** Asks for recorded times to be put right. Someone else approves before anything changes. */
export function CorrectionPanel({ attendance, byManager, onClose, onSaved }: CorrectionPanelProps) {
  const { shift } = attendance;
  const [form, setForm] = useState({ clockInAt: toLocalInput(attendance.clockInAt ?? shift.startAt), clockOutAt: toLocalInput(attendance.clockOutAt ?? shift.endAt), breakMinutes: String(attendance.breakMinutes || shift.breakMinutes), reason: '' });
  const [error, setError] = useState('');
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function send() {
    try {
      const data = { clockInAt: new Date(form.clockInAt).toISOString(), clockOutAt: new Date(form.clockOutAt).toISOString(), breakMinutes: Number(form.breakMinutes || 0), reason: form.reason };
      await (byManager ? services.attendance.manualEntry(shift.id, data) : services.attendance.requestCorrection(shift.id, data));
      toast('Sent for approval.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Correct attendance" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={send} disabled={form.reason.trim().length < 5 || !form.clockInAt || !form.clockOutAt}>Send for approval</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{formatDate(shift.shiftDate)}, {shift.startTime}–{shift.endTime}{shift.userName ? `, ${shift.userName}` : ''}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextField label="Started" type="datetime-local" value={form.clockInAt} onChange={set('clockInAt')} required />
      <TextField label="Finished" type="datetime-local" value={form.clockOutAt} onChange={set('clockOutAt')} required />
      <TextField label="Breaks taken (minutes)" type="number" value={form.breakMinutes} onChange={set('breakMinutes')} />
      <TextAreaField label="What happened?" value={form.reason} onChange={set('reason')} rows={3} required />
    </SideSlider>
  );
}
