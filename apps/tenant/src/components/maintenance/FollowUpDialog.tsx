'use client';

import { useState } from 'react';
import type { WorkOrderDetail } from '@growthplug-care/shared-types';
import { SelectField, TextField, toast } from '@growthplug-care/shared-ui';
import { WORK_ORDER_PRIORITY_OPTIONS } from '../../constants/maintenance';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface FollowUpDialogProps {
  workOrder: WorkOrderDetail;
  itemIndex: number;
  onClose: () => void;
  onDone: (updated: WorkOrderDetail) => void;
}

/** Turns a failed inspection item into a repair job or a corrective action. */
export function FollowUpDialog({ workOrder, itemIndex, onClose, onDone }: FollowUpDialogProps) {
  const item = workOrder.checklist[itemIndex];
  const canRaiseAction = usePermission('correctiveAction:create', workOrder.careHomeId);
  const [mode, setMode] = useState<'WORK_ORDER' | 'ACTION'>('WORK_ORDER');
  const [title, setTitle] = useState(`Put right: ${item?.text ?? ''}`.slice(0, 160));
  const [priority, setPriority] = useState('MEDIUM');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (title.trim().length < 3) return setError('Give the follow-up a short title.');
    setBusy(true);
    try {
      const updated = await services.maintenance.followUp(workOrder.id, { itemIndex, mode, title: title.trim(), priority });
      toast(mode === 'WORK_ORDER' ? 'Repair job raised.' : 'Corrective action raised.');
      onDone(updated);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Follow up a failed item" style={{ width: 'min(520px, 100%)' }}>
        <h2>Follow up a failed item</h2>
        <p className="muted">“{item?.text}”{item?.note ? ` — ${item.note}` : ''}</p>
        <SelectField label="What should happen?" value={mode} onChange={(value) => setMode(value as 'WORK_ORDER' | 'ACTION')} options={[{ value: 'WORK_ORDER', label: 'Raise a repair job' }, ...(canRaiseAction ? [{ value: 'ACTION', label: 'Raise a corrective action' }] : [])]} />
        <TextField label="Title" value={title} onChange={setTitle} required />
        <SelectField label="Priority" value={priority} onChange={setPriority} options={WORK_ORDER_PRIORITY_OPTIONS} />
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className="btn primary" onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : 'Raise it'}</button>
        </div>
      </div>
    </div>
  );
}
