'use client';

import { useEffect, useState } from 'react';
import { SHIFT_REQUEST_KIND_LABELS, type RotaStaffOption } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, formatDate, toast } from '@growthplug-care/shared-ui';
import type { ShiftRequestPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function ShiftRequestPanel({ shift, kind, onClose, onSaved }: ShiftRequestPanelProps) {
  const [colleagues, setColleagues] = useState<RotaStaffOption[]>([]);
  const [proposed, setProposed] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (kind === 'SWAP') services.rotaStaffing.colleagues(shift.careHomeId).then(setColleagues).catch(() => setColleagues([]));
  }, [kind, shift.careHomeId]);

  async function send() {
    try {
      await services.rotaStaffing.askAboutShift(shift.id, { kind, ...(proposed ? { proposedUserId: proposed } : {}), ...(note ? { note } : {}) });
      toast('Sent to your manager.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title={SHIFT_REQUEST_KIND_LABELS[kind]} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={send}>Send request</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{formatDate(shift.shiftDate)}, {shift.startTime}–{shift.endTime}, {shift.careHomeName}. Nothing changes until a manager approves.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {kind === 'SWAP' ? <SelectField label="Colleague who could take it (optional)" value={proposed} onChange={setProposed} options={[{ value: '', label: 'No one in mind' }, ...colleagues.map((row) => ({ value: row.id, label: row.name }))]} /> : null}
      <TextAreaField label="Note (optional)" value={note} onChange={setNote} rows={3} />
    </SideSlider>
  );
}
