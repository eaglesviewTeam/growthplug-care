'use client';

import { useState } from 'react';
import type { PurchaseOrderDetail } from '@growthplug-care/shared-types';
import { CheckboxField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import type { ReceiptLineForm } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface ReceiveGoodsPanelProps {
  order: PurchaseOrderDetail;
  onClose: () => void;
  onReceived: () => void;
}

/** Counting a delivery in. Big number boxes for each item still to come, and a way to say something is wrong. */
export function ReceiveGoodsPanel({ order, onClose, onReceived }: ReceiveGoodsPanelProps) {
  const waiting = order.lines.filter((line) => line.outstandingQuantity > 0);
  const [entries, setEntries] = useState<Record<string, ReceiptLineForm>>(Object.fromEntries(waiting.map((line) => [line.id, { quantity: '', issue: '', hasProblem: false }])));
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [closeShort, setCloseShort] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (id: string, change: Partial<ReceiptLineForm>) => setEntries((current) => ({ ...current, [id]: { ...current[id], ...change } }));

  async function save() {
    const lines = waiting
      .map((line) => ({ line, entry: entries[line.id] }))
      .filter(({ entry }) => entry.quantity.trim() !== '' || (entry.hasProblem && entry.issue.trim()))
      .map(({ line, entry }) => ({ lineId: line.id, quantity: entry.quantity.trim() === '' ? 0 : Number(entry.quantity), issue: entry.hasProblem ? entry.issue.trim() || undefined : undefined }));
    for (const entry of lines) {
      const line = waiting.find((candidate) => candidate.id === entry.lineId);
      if (!Number.isFinite(entry.quantity) || entry.quantity < 0) return setError('Quantities must be numbers, 0 or more.');
      if (line && entry.quantity > line.outstandingQuantity) return setError(`${line.description}: only ${line.outstandingQuantity} still to arrive.`);
    }
    if (!lines.length) return setError('Enter how many of at least one item arrived.');
    setBusy(true);
    setError('');
    try {
      await services.procurement.receiveOrder(order.id, { receivedAt: new Date(`${receivedAt}T12:00:00Z`).toISOString(), lines, notes: notes.trim() || undefined, closeShort: closeShort || undefined });
      toast('Delivery recorded.');
      onReceived();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Record a delivery"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save the delivery'}</button></>}
    >
      <p className="muted" style={{ marginTop: 0 }}>Count what actually arrived. Leave an item blank if none of it came.</p>
      <div className="stack">
        {waiting.map((line) => {
          const entry = entries[line.id];
          return (
            <fieldset key={line.id} className="card" style={{ margin: 0 }}>
              <legend><strong>{line.description}</strong></legend>
              <div className="muted small-text">Ordered {line.quantity} {line.unit ?? ''} · {line.outstandingQuantity} still to come</div>
              <div className="row" style={{ marginTop: '.6rem' }}>
                <div className="field grow" style={{ marginBottom: 0 }}>
                  <label htmlFor={`receive-${line.id}`}>How many arrived</label>
                  <input id={`receive-${line.id}`} type="number" inputMode="decimal" min="0" max={line.outstandingQuantity} step="any" value={entry.quantity} onChange={(event) => set(line.id, { quantity: event.target.value })} style={{ fontSize: '1.4rem', minHeight: 56 }} />
                </div>
                <button type="button" className="btn" onClick={() => set(line.id, { quantity: String(line.outstandingQuantity) })} style={{ alignSelf: 'flex-end', minHeight: 56 }}>All {line.outstandingQuantity}</button>
              </div>
              <CheckboxField label="There is a problem with this item" checked={entry.hasProblem} onChange={(checked) => set(line.id, { hasProblem: checked })} />
              {entry.hasProblem ? (
                <div className="field">
                  <label htmlFor={`issue-${line.id}`}>What is wrong?</label>
                  <input id={`issue-${line.id}`} value={entry.issue} onChange={(event) => set(line.id, { issue: event.target.value })} maxLength={500} placeholder="Damaged, wrong item, not delivered…" />
                </div>
              ) : null}
            </fieldset>
          );
        })}
      </div>
      <div className="field" style={{ marginTop: '1rem' }}>
        <label htmlFor="receive-date">Date it arrived</label>
        <input id="receive-date" type="date" value={receivedAt} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setReceivedAt(event.target.value)} />
      </div>
      <TextAreaField label="Notes (optional)" value={notes} onChange={setNotes} rows={2} />
      <CheckboxField label="The supplier will not send the rest. Finish this order as it stands." checked={closeShort} onChange={setCloseShort} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
    </SideSlider>
  );
}
