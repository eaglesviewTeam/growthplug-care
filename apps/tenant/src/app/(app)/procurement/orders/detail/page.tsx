'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { formatPounds, type ActivityView, type PurchaseOrderDetail, type SupplierView } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, StatusFrom, TextAreaField, TextField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { OrderDialog } from '../../../../../components/procurement/OrderDialog';
import { OrderEvidence } from '../../../../../components/procurement/OrderEvidence';
import { ReceiveGoodsPanel } from '../../../../../components/procurement/ReceiveGoodsPanel';
import { DELIVERY_STATE_TONES, ORDER_STATUS_TONES } from '../../../../../constants/procurement';
import type { OrderDialogMode } from '../../../../../interfaces/procurement.interface';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [order, setOrder] = useState<PurchaseOrderDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<OrderDialogMode | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [suppliers, setSuppliers] = useState<SupplierView[]>([]);
  const [draft, setDraft] = useState({ supplierId: '', expectedAt: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const canAddEvidence = usePermission('evidence:create', order?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.procurement.order(id).then((row) => {
      setOrder(row);
      setDraft({ supplierId: row.supplierId, expectedAt: row.expectedAt?.slice(0, 10) ?? '', notes: row.notes ?? '' });
    }).catch((error) => setProblem(messageOf(error)));
    services.procurement.orderActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (order?.permissions.canEdit) services.procurement.suppliers({ ...OPTIONS_QUERY, status: 'APPROVED' }).then((result) => setSuppliers(result.data)).catch(() => undefined);
  }, [order?.permissions.canEdit]);

  async function saveDraft() {
    setSaving(true);
    try {
      await services.procurement.updateOrder(id, { supplierId: draft.supplierId, expectedAt: draft.expectedAt ? new Date(`${draft.expectedAt}T12:00:00Z`).toISOString() : undefined, notes: draft.notes.trim() || undefined });
      toast('Order saved.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.procurement.commentOnOrder(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/procurement/?tab=orders">Back to orders</Link></p></div>;
  if (!order) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = order;
  const awaiting = order.status === 'SENT' || order.status === 'PARTIALLY_RECEIVED';
  return (
    <>
      <PageHeader
        title={`${order.reference} · ${order.supplierName}`}
        subtitle={`${order.careHomeName}${order.requestReference ? ` · from ${order.requestReference}` : ''}`}
        actions={
          <>
            <Link href="/procurement/?tab=orders" className="btn">Back</Link>
            {order.requestId ? <Link href={`/procurement/detail/?id=${order.requestId}`} className="btn">See the request</Link> : null}
            {permissions.canCancel ? <button type="button" className="btn danger" onClick={() => setDialog('cancel')}>Cancel order</button> : null}
            {permissions.canSend ? <button type="button" className="btn primary" onClick={() => setDialog('send')}>Mark as sent</button> : null}
            {permissions.canReceive ? <button type="button" className="btn primary" onClick={() => setReceiving(true)}>Record a delivery</button> : null}
          </>
        }
      />
      {awaiting && order.deliveryState !== 'ON_TRACK' ? (
        <div className={`alert ${order.deliveryState === 'OVERDUE' ? 'r' : 'a'}`} role="status"><span><strong>{DELIVERY_STATE_TONES[order.deliveryState].label}:</strong> {order.expectedAt ? `expected ${formatDate(order.expectedAt)}` : 'no delivery date set'}.</span></div>
      ) : null}
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={ORDER_STATUS_TONES} value={order.status} /></div>
              <div><div className="muted small-text">Total</div><strong style={{ fontSize: '1.3rem' }}>{formatPounds(order.total)}</strong></div>
              <div><div className="muted small-text">Delivered so far</div><strong>{order.receivedPercent}%</strong></div>
              <div><div className="muted small-text">Expected</div><strong>{order.expectedAt ? formatDate(order.expectedAt) : 'Not set'}</strong></div>
              <div><div className="muted small-text">Budget heading</div><strong>{order.budgetCategory ?? 'Not set'}</strong></div>
            </div>
            {order.notes && !permissions.canEdit ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Notes:</strong> {order.notes}</p> : null}
          </div>
          {permissions.canEdit ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Order details</h3>
              <SelectField label="Supplier" value={draft.supplierId} onChange={(value) => setDraft({ ...draft, supplierId: value })} options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))} />
              <TextField label="Expected delivery" type="date" value={draft.expectedAt} onChange={(value) => setDraft({ ...draft, expectedAt: value })} />
              <TextAreaField label="Notes" value={draft.notes} onChange={(value) => setDraft({ ...draft, notes: value })} rows={2} />
              <button type="button" className="btn small" onClick={saveDraft} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          ) : null}
          <div className="card flush">
            <h3 style={{ margin: '1rem 1.1rem 0' }}>Items</h3>
            <div className="table-wrap">
              <table className="responsive-table">
                <thead><tr><th scope="col">Item</th><th scope="col">Ordered</th><th scope="col">Arrived</th><th scope="col">Still to come</th><th scope="col">Price each</th></tr></thead>
                <tbody>
                  {order.lines.map((line) => (
                    <tr key={line.id}>
                      <td data-label="Item">{line.description}</td>
                      <td data-label="Ordered">{line.quantity} {line.unit ?? ''}</td>
                      <td data-label="Arrived">{line.receivedQuantity}</td>
                      <td data-label="Still to come">{line.outstandingQuantity ? <strong>{line.outstandingQuantity}</strong> : <span className="muted">Nothing</span>}</td>
                      <td data-label="Price each">{formatPounds(line.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Deliveries</h3>
            {!order.receipts.length ? <p className="muted" style={{ margin: 0 }}>Nothing has arrived yet.</p> : (
              <ul className="timeline">
                {order.receipts.map((receipt) => (
                  <li key={receipt.id}>
                    <time>{formatDate(receipt.receivedAt)}</time>
                    <div>
                      <strong>Counted in by {receipt.receivedByName}</strong>{receipt.hasDiscrepancy ? <> <span className="badge r">Problem to check</span></> : null}
                      <ul style={{ margin: '.3rem 0', paddingLeft: '1.1rem' }}>
                        {receipt.lines.map((line) => <li key={line.lineId}>{line.quantity} × {line.description}{line.issue ? <> — <strong>{line.issue}</strong></> : null}</li>)}
                      </ul>
                      {receipt.notes ? <div style={{ whiteSpace: 'pre-wrap' }}>{receipt.notes}</div> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="stack">
          <OrderEvidence orderId={order.id} canAdd={canAddEvidence && order.status !== 'CANCELLED'} />
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Conversation</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {dialog ? <OrderDialog order={order} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
      {receiving ? <ReceiveGoodsPanel order={order} onClose={() => setReceiving(false)} onReceived={load} /> : null}
    </>
  );
}

export default function OrderDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
