'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { formatPounds, type ActivityView, type ContractView } from '@growthplug-care/shared-types';
import { PageHeader, StatusFrom, TextAreaField, formatDate, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { ContractEvidence } from '../../../../../components/business/ContractEvidence';
import { ContractPanel } from '../../../../../components/business/ContractPanel';
import { CONTRACT_MILESTONE_LABELS, CONTRACT_STATUS_TONES } from '../../../../../constants/business';
import { services } from '../../../../../lib/api';
import { usePermission } from '../../../../../lib/usePermission';
import { messageOf } from '../../../../../lib/validation';

function DetailView() {
  const id = useSearchParams().get('id') ?? '';
  const [contract, setContract] = useState<ContractView | null>(null);
  const [problem, setProblem] = useState('');
  const [comments, setComments] = useState<ActivityView[]>([]);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const canAddEvidence = usePermission('evidence:create', contract?.careHomeId);

  const load = useCallback(() => {
    if (!id) return;
    services.business.contract(id).then(setContract).catch((error) => setProblem(messageOf(error)));
    services.business.contractActivity(id).then(setComments).catch(() => undefined);
  }, [id]);
  useEffect(load, [load]);

  async function endContract() {
    if (reason.trim().length < 5) return toast('Please write a few words.', 'error');
    setBusy(true);
    try {
      setContract(await services.business.terminateContract(id, reason.trim()));
      toast('Contract ended.');
      setEnding(false);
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
      setComments(await services.business.commentOnContract(id, comment.trim()));
      setComment('');
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/business/?tab=contracts">Back to contracts</Link></p></div>;
  if (!contract) return <div className="stack" aria-busy="true"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 240 }} /></div>;

  const ended = contract.status === 'TERMINATED';
  const bannerTone = contract.status === 'EXPIRED' || contract.milestone === 'NOTICE_PASSED' ? 'r' : 'a';
  return (
    <>
      <PageHeader
        title={`${contract.reference} · ${contract.title}`}
        subtitle={`${contract.counterparty ?? contract.supplierName ?? 'No supplier recorded'} · ${contract.careHomeName ?? 'Whole organisation'}`}
        actions={
          <>
            <Link href="/business/?tab=contracts" className="btn">Back</Link>
            {contract.canEdit && !ended ? <button type="button" className="btn" onClick={() => setEditing(true)}>Change</button> : null}
            {contract.canEdit && !ended ? <button type="button" className="btn danger" onClick={() => setEnding(true)}>End the contract</button> : null}
          </>
        }
      />
      {contract.milestone && !ended ? (
        <div className={`alert ${bannerTone}`} role="status"><span><strong>{CONTRACT_MILESTONE_LABELS[contract.milestone]}.</strong>{contract.noticeByDate ? ` Notice must be given by ${formatDate(contract.noticeByDate)}.` : ''}</span></div>
      ) : null}
      <div className="grid two">
        <div className="stack">
          <div className="card">
            <div className="grid auto" style={{ gap: '1rem' }}>
              <div><div className="muted small-text">Status</div><StatusFrom map={CONTRACT_STATUS_TONES} value={contract.status} /></div>
              <div><div className="muted small-text">Starts</div><strong>{formatDate(contract.startDate)}</strong></div>
              <div><div className="muted small-text">Ends</div><strong>{contract.endDate ? formatDate(contract.endDate) : 'No end date'}</strong></div>
              <div><div className="muted small-text">Renews</div><strong>{contract.renewalDate ? formatDate(contract.renewalDate) : 'Not set'}</strong>{contract.autoRenews ? <div className="cell-sub">Renews on its own</div> : null}</div>
              <div><div className="muted small-text">Notice period</div><strong>{contract.noticeDays} days</strong></div>
              <div><div className="muted small-text">Give notice by</div><strong>{contract.noticeByDate ? formatDate(contract.noticeByDate) : 'Not set'}</strong>{contract.daysToNoticeBy !== null && !ended ? <div className="cell-sub">{contract.daysToNoticeBy >= 0 ? `${contract.daysToNoticeBy} days to go` : `${Math.abs(contract.daysToNoticeBy)} days ago`}</div> : null}</div>
              <div><div className="muted small-text">Value</div><strong>{contract.value === null ? 'Not set' : formatPounds(contract.value)}</strong></div>
              <div><div className="muted small-text">Looked after by</div><strong>{contract.ownerName ?? 'Nobody yet'}</strong></div>
            </div>
            {contract.notes ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}><strong>Notes:</strong> {contract.notes}</p> : null}
          </div>
          <ContractEvidence contractId={contract.id} canAdd={canAddEvidence && !ended} />
        </div>
        <div className="stack">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>History and notes</h3>
            <TextAreaField label="Add a note" value={comment} onChange={setComment} rows={2} />
            <button type="button" className="btn small" onClick={postComment} disabled={!comment.trim()}>Post note</button>
            <ul className="timeline">
              {comments.map((entry) => <li key={entry.id}><time>{formatDateTime(entry.createdAt)}</time><div><strong>{entry.authorName}</strong><div>{entry.body}</div></div></li>)}
            </ul>
          </div>
        </div>
      </div>
      {editing ? <ContractPanel contract={contract} onClose={() => setEditing(false)} onSaved={load} /> : null}
      {ending ? (
        <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setEnding(false)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label="End the contract" style={{ width: 'min(520px, 100%)' }}>
            <h2>End this contract</h2>
            <TextAreaField label="Why is it ending?" value={reason} onChange={setReason} required rows={3} hint="It stops being chased for notice dates. The record is kept." />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setEnding(false)} disabled={busy}>Close</button>
              <button type="button" className="btn danger" onClick={endContract} disabled={busy}>{busy ? 'Please wait…' : 'End the contract'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function ContractDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}
