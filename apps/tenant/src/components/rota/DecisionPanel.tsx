'use client';

import { useEffect, useState } from 'react';
import type { RotaStaffOption } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import type { DecisionPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

export function DecisionPanel({ title, summary, swapShift, decide, onClose, onSaved }: DecisionPanelProps) {
  const [note, setNote] = useState('');
  const [taker, setTaker] = useState(swapShift?.proposedUserId ?? '');
  const [staff, setStaff] = useState<RotaStaffOption[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (swapShift) services.rota.staff(swapShift.careHomeId).then(setStaff).catch(() => setStaff([]));
  }, [swapShift?.careHomeId]);

  async function send(decision: 'APPROVE' | 'REJECT') {
    setBusy(true);
    setError('');
    try {
      await decide({ decision, ...(note ? { note } : {}), ...(decision === 'APPROVE' && taker ? { userId: taker } : {}) });
      toast(decision === 'APPROVE' ? 'Approved.' : 'Declined.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <SideSlider title={title} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Close</button><button type="button" className="btn danger" disabled={busy || !note.trim()} onClick={() => send('REJECT')}>Decline</button><button type="button" className="btn primary" disabled={busy} onClick={() => send('APPROVE')}>Approve</button></>}>
      <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{summary}</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {swapShift ? <SelectField label="Who takes the shift" value={taker} onChange={setTaker} options={[{ value: '', label: 'Leave it unfilled' }, ...staff.filter((row) => row.id !== swapShift.requestedById).map((row) => ({ value: row.id, label: row.name }))]} /> : null}
      <TextAreaField label="Note (needed if you decline)" value={note} onChange={setNote} rows={3} />
    </SideSlider>
  );
}
