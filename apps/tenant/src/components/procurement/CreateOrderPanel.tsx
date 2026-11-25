'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { formatPounds, type PurchaseOrderDetail, type PurchaseRequestDetail, type PurchaseRequestSummary, type SupplierView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { BUDGET_CATEGORY_OPTIONS, EMPTY_LINE } from '../../constants/procurement';
import type { LineForm } from '../../interfaces/procurement.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { LineEditor, lineProblem, linesToPayload } from './LineEditor';

interface CreateOrderPanelProps {
  /** An approved request to order. Leave out to pick one, or to place a direct order. */
  requestId?: string;
  onClose: () => void;
  onCreated: (order: PurchaseOrderDetail) => void;
}

/** An order to a supplier: from an approved request, or placed directly by someone who may approve the amount. */
export function CreateOrderPanel({ requestId, onClose, onCreated }: CreateOrderPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const canApprove = usePermission('procurement:approve');
  const [mode, setMode] = useState<'request' | 'direct'>('request');
  const [requests, setRequests] = useState<PurchaseRequestSummary[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierView[]>([]);
  const [chosenRequest, setChosenRequest] = useState(requestId ?? '');
  const [request, setRequest] = useState<PurchaseRequestDetail | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [expectedAt, setExpectedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [direct, setDirect] = useState({ careHomeId: homes.length === 1 ? homes[0].id : '', title: '', budgetCategory: '' });
  const [lines, setLines] = useState<LineForm[]>([{ ...EMPTY_LINE }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.procurement.suppliers({ ...OPTIONS_QUERY, status: 'APPROVED' }).then((result) => setSuppliers(result.data)).catch(() => undefined);
    if (!requestId) services.procurement.requests({ ...OPTIONS_QUERY, status: 'APPROVED' }).then((result) => setRequests(result.data)).catch(() => undefined);
  }, [requestId]);

  useEffect(() => {
    if (mode !== 'request' || !chosenRequest) return setRequest(null);
    services.procurement.request(chosenRequest).then(setRequest).catch((caught) => setError(messageOf(caught)));
  }, [mode, chosenRequest]);

  async function save() {
    if (!supplierId) return setError('Choose the supplier.');
    if (mode === 'request' && !chosenRequest) return setError('Choose the approved request you are ordering.');
    if (mode === 'direct') {
      if (!direct.careHomeId) return setError('Choose the care home.');
      if (direct.title.trim().length < 3) return setError('Say what the order is for.');
      if (!direct.budgetCategory) return setError('Choose what the spend is for.');
      const problem = lineProblem(lines);
      if (problem) return setError(problem);
    }
    setBusy(true);
    setError('');
    try {
      const common = { supplierId, expectedAt: expectedAt ? new Date(`${expectedAt}T12:00:00Z`).toISOString() : undefined, notes: notes.trim() || undefined };
      const order = mode === 'request'
        ? await services.procurement.createOrder({ ...common, requestId: chosenRequest })
        : await services.procurement.createOrder({ ...common, direct: { careHomeId: direct.careHomeId, title: direct.title.trim(), budgetCategory: direct.budgetCategory }, lines: linesToPayload(lines) });
      toast(`Order ${order.reference} created as a draft.`);
      onCreated(order);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="New order"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Create the order'}</button></>}
    >
      {!requestId && canApprove ? (
        <SelectField label="What kind of order?" value={mode} onChange={(value) => setMode(value as 'request' | 'direct')} options={[{ value: 'request', label: 'From an approved request' }, { value: 'direct', label: 'Direct order (I can approve this amount)' }]} />
      ) : null}
      {mode === 'request' ? (
        <>
          {!requestId ? <SelectField label="Approved request" value={chosenRequest} onChange={setChosenRequest} options={requests.map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.title} · ${formatPounds(entry.totalEstimate)}` }))} placeholder={requests.length ? 'Choose a request' : 'No approved requests waiting'} required /> : null}
          {request ? (
            <div className="card" style={{ marginBottom: '1rem' }}>
              <strong>{request.title}</strong>
              <div className="cell-sub">{request.reference} · {request.careHomeName}</div>
              <ul style={{ paddingLeft: '1.1rem' }}>{request.lines.map((line) => <li key={line.id}>{line.quantity} {line.unit ?? ''} {line.description}: {formatPounds(line.lineTotal)}</li>)}</ul>
              <div className="row between"><span>Approved total</span><strong>{formatPounds(request.totalEstimate)}</strong></div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <SelectField label="Care home" value={direct.careHomeId} onChange={(value) => setDirect({ ...direct, careHomeId: value })} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />
          <TextField label="What is the order for?" value={direct.title} onChange={(value) => setDirect({ ...direct, title: value })} required maxLength={160} />
          <SelectField label="Budget heading" value={direct.budgetCategory} onChange={(value) => setDirect({ ...direct, budgetCategory: value })} options={BUDGET_CATEGORY_OPTIONS} placeholder="Choose one" required />
          <LineEditor lines={lines} onChange={setLines} />
        </>
      )}
      <SelectField label="Supplier" value={supplierId} onChange={setSupplierId} options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))} placeholder="Choose an approved supplier" required hint="Only approved suppliers can be ordered from." />
      <TextField label="Expected delivery" type="date" value={expectedAt} onChange={setExpectedAt} hint="You can set this again when you send the order." />
      <TextAreaField label="Notes for the order (optional)" value={notes} onChange={setNotes} rows={2} />
      {error ? <div className="alert r" role="alert">{error}</div> : null}
    </SideSlider>
  );
}
