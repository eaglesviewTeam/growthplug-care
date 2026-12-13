'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { APPROVER_TIER_LABELS, formatPounds, type ActivityView, type PurchaseRequestDetail } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { CreateOrderPanel } from '../../../../components/procurement/CreateOrderPanel';
import { DecisionDialog } from '../../../../components/procurement/DecisionDialog';
import { RequestPanel } from '../../../../components/procurement/RequestPanel';
import { ORDER_STATUS_TONES, REQUEST_STATUS_TONES } from '../../../../constants/procurement';
import type { RequestDecisionMode } from '../../../../interfaces/procurement.interface';
import { services } from '../../../../lib/api';
import { messageOf } from '../../../../lib/validation';

function DetailView() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [request, setRequest] = useState<PurchaseRequestDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [dialog, setDialog] = useState<RequestDecisionMode | null>(null);
  const [editing, setEditing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    services.procurement.request(id).then(setRequest).catch((error) => setProblem(messageOf(error)));
    services.procurement.requestActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function submit() {
    setBusy(true);
    try {
      setRequest(await services.procurement.submitRequest(id));
      toast('Sent for approval.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    if (!comment.trim()) return;
    try {
      setComments(await services.procurement.commentOnRequest(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/procurement/">Back to procurement</Link></p></div>;
  if (!request) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const { permissions } = request;
  return (
    <>
      <PageHeader
        title={`${request.reference} · ${request.title}`}
        subtitle={`${request.careHomeName} · raised by ${request.requestedByName}`}
        actions={
          <>
            <Link href="/procurement/" className="btn">Back</Link>
            {permissions.canEdit ? <button type="button" className="btn" onClick={() => setEditing(true)}>Change</button> : null}
            {permissions.canCancel ? <button type="button" className="btn danger" onClick={() => setDialog('cancel')}>Cancel request</button> : null}
            {permissions.canReject ? <button type="button" className="btn danger" onClick={() => setDialog('reject')}>Do not approve</button> : null}
            {permissions.canApprove ? <button type="button" className="btn primary" onClick={() => setDialog('approve')}>Approve</button> : null}
            {permissions.canSubmit ? <button type="button" className="btn primary" onClick={submit} disabled={busy}>Send for approval</button> : null}
            {permissions.canOrder ? <button type="button" className="btn primary" onClick={() => setOrdering(true)}>Order this</button> : null}
          </>
        }
      />
      {permissions.approveBlockedReason ? <div className="alert a" role="status"><span>{permissions.approveBlockedReason}</span></div> : null}
      {request.status === 'SUBMITTED' && !permissions.approveBlockedReason && !permissions.canApprove ? (
        <div className="alert b" role="status"><span>Waiting for approval. {APPROVER_TIER_LABELS[request.requiredApprover]} can approve a request this size.</span></div>
      ) : null}
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={REQUEST_STATUS_TONES} value={request.status} /></div>
              <div><div className="muted small-text">Total</div><strong style={{ fontSize: '1.3rem' }}>{formatPounds(request.totalEstimate)}</strong></div>
              <div><div className="muted small-text">Budget heading</div><strong>{request.budgetCategory ?? 'Not set'}</strong></div>
              <div><div className="muted small-text">Needed by</div><strong>{request.neededBy ? formatDate(request.neededBy) : 'Not set'}</strong></div>
            </div>
            {request.justification ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Why:</strong> {request.justification}</p> : null}
          </div>
          <div className="card flush">
            <h3 style={{ margin: '1rem 1.1rem 0' }}>Items</h3>
            <div className="table-wrap">
              <table className="responsive-table">
                <thead><tr><th scope="col">Item</th><th scope="col">How many</th><th scope="col">Price each</th><th scope="col">Total</th></tr></thead>
                <tbody>
                  {request.lines.map((line) => (
                    <tr key={line.id}>
                      <td data-label="Item">{line.description}</td>
                      <td data-label="How many">{line.quantity} {line.unit ?? ''}</td>
                      <td data-label="Price each">{formatPounds(line.unitPrice)}</td>
                      <td data-label="Total">{formatPounds(line.lineTotal)}</td>
                    </tr>
                  ))}
                  <tr><td data-label="" colSpan={3}><strong>Total</strong></td><td data-label="Total"><strong>{formatPounds(request.totalEstimate)}</strong></td></tr>
                </tbody>
              </table>
            </div>
          </div>
          {request.approvedByName ? (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>{request.status === 'REJECTED' ? 'Not approved' : 'Approved'}</h3>
              <p style={{ margin: 0 }}>By {request.approvedByName}{request.approvedAt ? ` on ${formatDate(request.approvedAt)}` : ''}.</p>
              {request.decisionComments ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{request.decisionComments}</p> : null}
            </div>
          ) : null}
        </div>
        <div className="stack">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Orders</h3>
            {!request.orders.length ? <p className="muted" style={{ margin: 0 }}>Nothing has been ordered yet.</p> : (
              <ul className="timeline">
                {request.orders.map((order) => <li key={order.id}><Link href={`/procurement/orders/detail/?id=${order.id}`}>{order.reference}</Link> · {order.supplierName} · {formatPounds(order.total)} <StatusFrom map={ORDER_STATUS_TONES} value={order.status} /></li>)}
              </ul>
            )}
          </div>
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
      {dialog ? <DecisionDialog requestId={request.id} mode={dialog} onClose={() => setDialog(null)} onDone={load} /> : null}
      {editing ? <RequestPanel existing={request} onClose={() => setEditing(false)} onSaved={load} /> : null}
      {ordering ? <CreateOrderPanel requestId={request.id} onClose={() => setOrdering(false)} onCreated={(order) => { router.push(`/procurement/orders/detail/?id=${order.id}`); }} /> : null}
    </>
  );
}

export default function RequestDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
