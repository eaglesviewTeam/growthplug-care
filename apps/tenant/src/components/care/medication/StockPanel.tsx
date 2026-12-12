'use client';

import { useEffect, useState } from 'react';
import { CONTROLLED_DRUG_NOTE, STOCK_MOVEMENT_LABELS } from '@growthplug-care/shared-types';
import type { MedicationStockDetail } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { STOCK_MOVEMENT_OPTIONS } from '../../../constants/medication-oversight';
import type { StockPanelProps } from '../../../interfaces/medication-oversight.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';

/** One medicine's stock: record a change, and read every change made so far. */
export function StockPanel({ stock, onClose, onSaved }: StockPanelProps) {
  const [detail, setDetail] = useState<MedicationStockDetail | null>(null);
  const [witnesses, setWitnesses] = useState<{ id: string; name: string }[]>([]);
  const [kind, setKind] = useState('RECEIVED');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [witnessUserId, setWitnessUserId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.careMedication.stockDetail(stock.id).then(setDetail).catch((failure) => setError(messageOf(failure)));
    if (stock.isControlled) services.careMedication.witnesses(stock.careHomeId).then(setWitnesses).catch(() => setWitnesses([]));
  }, [stock.id, stock.isControlled, stock.careHomeId]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const result = await services.careMedication.moveStock(stock.id, { kind, quantity: Number(quantity), reason: reason || undefined, witnessUserId: witnessUserId || undefined });
      setDetail(result);
      setQuantity('');
      setReason('');
      toast('Stock updated.');
      onSaved();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  const current = detail ?? { ...stock, movements: [] };
  return (
    <SideSlider title={`Stock: ${stock.medicationName}`} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Close</button><button type="button" className="btn primary" onClick={save} disabled={busy || quantity === ''}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <p style={{ marginTop: 0 }}><strong>{current.quantity} {current.unit}</strong> in stock for {stock.residentName}{stock.isControlled ? ' · controlled drug' : ''}</p>
      {stock.isControlled ? <p className="muted small-text">{CONTROLLED_DRUG_NOTE}</p> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="What happened" value={kind} onChange={setKind} options={STOCK_MOVEMENT_OPTIONS} />
        <TextField label={kind === 'ADJUSTED' ? 'Amount counted' : 'Amount'} type="number" value={quantity} onChange={setQuantity} />
        <TextAreaField label={kind === 'ADJUSTED' ? 'Why was it corrected?' : 'Note (optional)'} value={reason} onChange={setReason} rows={2} required={kind === 'ADJUSTED'} />
        {stock.isControlled ? <SelectField label="Checked by" value={witnessUserId} onChange={setWitnessUserId} options={witnesses.map((person) => ({ value: person.id, label: person.name }))} placeholder="Choose who checked it" required /> : null}
      </div>
      <h4>History</h4>
      {current.movements.length ? current.movements.map((movement) => (
        <p key={movement.id} className="small-text">
          <strong>{STOCK_MOVEMENT_LABELS[movement.kind]}</strong> {movement.change > 0 ? '+' : ''}{movement.change} → {movement.balanceAfter} · {movement.recordedByName}{movement.witnessName ? `, checked by ${movement.witnessName}` : ''} · {formatDateTime(movement.recordedAt)}{movement.reason ? ` · ${movement.reason}` : ''}
        </p>
      )) : <p className="muted small-text">Nothing recorded yet.</p>}
    </SideSlider>
  );
}
