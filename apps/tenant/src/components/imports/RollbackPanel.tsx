'use client';

import { useEffect, useState } from 'react';
import type { ImportRollbackCheck } from '@growthplug-care/shared-types';
import { TextAreaField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { MIN_ROLLBACK_REASON_LENGTH } from '../../constants/imports';
import type { ImportStepProps } from '../../interfaces/import.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

/** Undo an import within a week, as long as nothing it created has been changed or built on. */
export function RollbackPanel({ batch, onChanged }: ImportStepProps) {
  const [check, setCheck] = useState<ImportRollbackCheck | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.imports.rollbackCheck(batch.id).then(setCheck).catch((failure) => toast(messageOf(failure), 'error'));
  }, [batch.id]);

  async function rollBack() {
    setBusy(true);
    try {
      onChanged(await services.imports.rollback(batch.id, reason.trim()));
      toast('The import was rolled back.');
    } catch (failure) {
      toast(messageOf(failure), 'error');
      services.imports.rollbackCheck(batch.id).then(setCheck).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (!check) return <div className="skeleton" style={{ height: 80 }} aria-busy="true" />;
  return (
    <details className="card stack">
      <summary>Undo this import</summary>
      <div className="stack">
        <p className="hint">{check.windowEndsAt ? `You can undo an import until ${formatDateTime(check.windowEndsAt)}. ` : ''}Undoing removes the {check.recordCount} {check.recordCount === 1 ? 'record' : 'records'} this import created. It is refused if any of them has been edited or used since.</p>
        {check.cannotBecause ? <p className="error" role="alert">{check.cannotBecause}</p> : null}
        {check.blockers.length ? (
          <div role="alert">
            <strong>These are in the way:</strong>
            <ul className="plain error">{check.blockers.map((blocker) => <li key={`${blocker.record}-${blocker.reason}`}><strong>{blocker.record}</strong>: {blocker.reason}</li>)}</ul>
          </div>
        ) : null}
        {check.notes.map((note) => <p key={note} className="hint">{note}</p>)}
        {check.allowed && batch.permissions.canRollback ? (
          <>
            <TextAreaField label="Why is it being undone?" value={reason} onChange={setReason} rows={2} required hint={`At least ${MIN_ROLLBACK_REASON_LENGTH} characters. This is kept in the record.`} />
            <button type="button" className="btn danger" disabled={busy || reason.trim().length < MIN_ROLLBACK_REASON_LENGTH} onClick={rollBack}>{busy ? 'Undoing…' : 'Undo this import'}</button>
          </>
        ) : null}
      </div>
    </details>
  );
}
