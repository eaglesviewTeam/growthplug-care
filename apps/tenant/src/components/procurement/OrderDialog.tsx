'use client';

import { useState } from 'react';
import type { PurchaseOrderDetail } from '@growthplug-care/shared-types';
import { TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { OrderDialogMode } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface OrderDialogProps {
  order: PurchaseOrderDetail;
  mode: OrderDialogMode;
  onClose: () => void;
  onDone: () => void;
}

const inAWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

/** Marking an order as sent, which sets when it is expected, or cancelling it with a reason. */
export function OrderDialog({ order, mode, onClose, onDone }: OrderDialogProps) {
  const [expectedAt, setExpectedAt] = useState(order.expectedAt?.slice(0, 10) ?? inAWeek());
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (mode === 'cancel' && reason.trim().length < 5) return setError('Please write a few words.');
    setBusy(true);
    try {
      if (mode === 'send') await services.procurement.sendOrder(order.id, new Date(`${expectedAt}T12:00:00Z`).toISOString());
      else await services.procurement.cancelOrder(order.id, reason.trim());
      toast(mode === 'send' ? 'Order marked as sent.' : 'Order cancelled.');
      onDone();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={mode === 'send' ? 'Send the order' : 'Cancel the order'} style={{ width: 'min(520px, 100%)' }}>
        <h2>{mode === 'send' ? 'Mark the order as sent' : 'Cancel this order'}</h2>
        {mode === 'send' ? (
          <>
            <p className="muted">Nothing is emailed from here. Place the order with {order.supplierName} however they prefer, then record it.</p>
            <TextField label="When do you expect it?" type="date" value={expectedAt} onChange={setExpectedAt} required />
          </>
        ) : <TextAreaField label="Why is it being cancelled?" value={reason} onChange={setReason} required rows={3} />}
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${mode === 'send' ? 'primary' : 'danger'}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : mode === 'send' ? 'Mark as sent' : 'Cancel the order'}</button>
        </div>
      </div>
    </div>
  );
}
