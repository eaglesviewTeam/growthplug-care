'use client';

import { useEffect, useState } from 'react';
import type { ActionPersonView, CorrectiveActionDetail } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ACTION_DIALOG_COPY } from '../../constants/actions';
import type { ActionDialogMode } from '../../interfaces/action.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface ActionDialogProps {
  action: CorrectiveActionDetail;
  mode: ActionDialogMode;
  onClose: () => void;
  onDone: () => void;
}

/** One small dialog for every step of an action's life; each step is a few words and a button. */
export function ActionDialog({ action, mode, onClose, onDone }: ActionDialogProps) {
  const copy = ACTION_DIALOG_COPY[mode];
  const canClose = usePermission('correctiveAction:close', action.careHomeId);
  const [text, setText] = useState('');
  const [progress, setProgress] = useState(String(Math.min(action.progress, 99)));
  const [alsoClose, setAlsoClose] = useState(false);
  const [ownerId, setOwnerId] = useState(action.ownerId ?? '');
  const [managerId, setManagerId] = useState(action.managerId ?? '');
  const [dueDate, setDueDate] = useState(action.dueDate.slice(0, 10));
  const [people, setPeople] = useState<ActionPersonView[]>([]);
  const [managers, setManagers] = useState<ActionPersonView[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'assign' || mode === 'reopen') services.actions.people(action.careHomeId, 'owner').then(setPeople).catch(() => undefined);
    if (mode === 'assign') services.actions.people(action.careHomeId, 'manager').then(setManagers).catch(() => undefined);
    // Only people who work in this care home can carry out its actions.
  }, [mode, action.careHomeId]);

  async function confirm() {
    if (mode === 'assign' && !ownerId) return setError('Choose who will do the work.');
    if (copy.required && text.trim().length < 3) return setError('Please add a few words.');
    setBusy(true);
    try {
      const note = text.trim();
      if (mode === 'assign') await services.actions.assign(action.id, { ownerId, managerId: managerId || undefined, dueDate: dueDate || undefined });
      else if (mode === 'progress') await services.actions.recordProgress(action.id, note, Math.max(0, Math.min(99, Number(progress) || 0)));
      else if (mode === 'submit') await services.actions.submit(action.id, note);
      else if (mode === 'verify') await services.actions.verify(action.id, note || undefined, alsoClose);
      else if (mode === 'reject') await services.actions.reject(action.id, note);
      else if (mode === 'close') await services.actions.close(action.id, note || undefined);
      else if (mode === 'reopen') await services.actions.reopen(action.id, note, dueDate || undefined);
      else await services.actions.cancel(action.id, note);
      toast(copy.done);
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
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(520px, 100%)' }}>
        <h2>{copy.title}</h2>
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        {mode === 'assign' ? (
          <>
            {people.length ? <SelectField label="Who will do the work?" value={ownerId} onChange={setOwnerId} placeholder="Choose…" options={people.map((person) => ({ value: person.id, label: person.displayName }))} required /> : <p className="muted small-text">Nobody is set up to work in this care home yet.</p>}
            {managers.length ? <SelectField label="Responsible manager" value={managerId} onChange={setManagerId} placeholder="Keep the current manager" options={managers.map((person) => ({ value: person.id, label: person.displayName }))} /> : null}
          </>
        ) : null}
        {mode === 'assign' || mode === 'reopen' ? <TextField label={mode === 'assign' ? 'Due by' : 'New due date (optional)'} type="date" value={dueDate} onChange={setDueDate} /> : null}
        {mode === 'progress' ? <TextField label="How far along is it (%)" type="number" value={progress} onChange={setProgress} hint="Up to 99. Submitting for verification marks it complete." /> : null}
        {copy.label ? <TextAreaField label={copy.label} value={text} onChange={setText} required={copy.required} /> : null}
        {mode === 'verify' && canClose ? <CheckboxField label="Close it as well" checked={alsoClose} onChange={setAlsoClose} /> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Not now</button>
          <button type="button" className={`btn ${copy.tone}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
