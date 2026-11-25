'use client';

import { useState } from 'react';
import { TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { ReconciliationCard } from './ReconciliationCard';

/** Steps 4 to 6: approval by a second person, the import itself, then reconciliation and sign-off. */
export function DecisionPanel({ batch, onChanged }: ImportStepProps) {
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [expectedTotal, setExpectedTotal] = useState(batch.expectedTotal === null ? '' : String(batch.expectedTotal));
  const { permissions } = batch;

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      const result = (await action()) as Parameters<typeof onChanged>[0];
      onChanged(result);
      toast(done);
    } catch (failure) {
      toast(messageOf(failure), 'error');
      onChanged(await services.imports.get(batch.id).catch(() => batch));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack">
      {batch.status === 'STAGED' ? (
        <>
          <h2>Approval</h2>
          <p>{batch.validRows} records are ready. A colleague other than the person who uploaded the file must approve them.</p>
          {!permissions.canApprove ? <p className="hint">You cannot approve this one: it needs someone with approval rights who did not upload it.</p> : null}
        </>
      ) : null}
      {batch.status === 'APPROVED' ? (
        <>
          <h2>Ready to import</h2>
          <p>Approved by {batch.approvedBy?.displayName ?? 'a colleague'}. Importing adds {batch.validRows} records. Nobody is emailed and no tasks are created. It is all or nothing: if anything goes wrong, nothing is saved.</p>
        </>
      ) : null}
      {batch.status === 'FAILED' ? <p className="error" role="alert">The import did not complete and nothing was saved. Check the file and try the import again, or reject it and upload a corrected file.</p> : null}
      {batch.status === 'REJECTED' ? <p className="error" role="alert">{batch.rolledBack ? `This import was undone. ${batch.signOffNotes?.replace(/^ROLLED BACK:\s*/, '') ?? ''}` : `This import was rejected: ${batch.signOffNotes}`}</p> : null}
      {batch.status === 'IMPORTED' ? (
        <>
          <h2>{batch.signedOff ? 'Signed off' : 'Check the totals and sign off'}</h2>
          <ReconciliationCard reconciliation={batch.reconciliation} />
          {batch.signedOff ? <p><strong>Sign-off note:</strong> {batch.signOffNotes}</p> : null}
          {permissions.canSignOff ? (
            <>
              <TextField label="How many records did the client expect?" type="number" value={expectedTotal} onChange={setExpectedTotal} />
              <TextAreaField label="Sign-off note" value={notes} onChange={setNotes} required hint="For example: Totals agree with the client's list of 120 homes." rows={3} />
            </>
          ) : null}
        </>
      ) : null}

      <div className="row-actions">
        {permissions.canApprove ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.imports.approve(batch.id), 'Approved.')}>Approve</button> : null}
        {permissions.canImport ? <button type="button" className="btn primary" disabled={busy} onClick={() => run(() => services.imports.runImport(batch.id), 'Import complete.')}>{busy ? 'Importing…' : 'Import now'}</button> : null}
        {permissions.canSignOff ? <button type="button" className="btn primary" disabled={busy || notes.trim().length < 3} onClick={() => run(() => services.imports.signOff(batch.id, notes, expectedTotal.trim() ? Number(expectedTotal) : undefined), 'Signed off.')}>Sign off</button> : null}
      </div>

      {permissions.canReject ? (
        <details>
          <summary>Reject this import</summary>
          <TextAreaField label="Why is it being rejected?" value={reason} onChange={setReason} rows={2} />
          <button type="button" className="btn danger" disabled={busy || reason.trim().length < 3} onClick={() => run(() => services.imports.reject(batch.id, reason), 'Import rejected.')}>Reject</button>
        </details>
      ) : null}
    </div>
  );
}
