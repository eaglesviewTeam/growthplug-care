'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { UserView, WorkOrderDetail } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { DIALOG_COPY, EMPTY_DIALOG_FORM } from '../../constants/maintenance';
import type { WorkOrderDialogForm, WorkOrderDialogMode } from '../../interfaces/maintenance.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface WorkOrderDialogProps {
  workOrder: WorkOrderDetail;
  mode: WorkOrderDialogMode;
  onClose: () => void;
  onDone: (updated: WorkOrderDetail) => void;
}

interface ChecklistAnswer {
  text: string;
  result: '' | 'PASS' | 'FAIL';
  note: string;
}

/** One dialog for every step that needs more than a click; each asks only for what the server needs. */
export function WorkOrderDialog({ workOrder, mode, onClose, onDone }: WorkOrderDialogProps) {
  const copy = DIALOG_COPY[mode];
  const [form, setForm] = useState<WorkOrderDialogForm>({ ...EMPTY_DIALOG_FORM, assigneeId: workOrder.assigneeId ?? '', dueDate: workOrder.dueDate?.slice(0, 10) ?? '' });
  const [answers, setAnswers] = useState<ChecklistAnswer[]>(workOrder.checklist.map((item) => ({ text: item.text, result: item.result ?? '', note: item.note ?? '' })));
  const [people, setPeople] = useState<UserView[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canViewUsers = usePermission('user:view');
  const set = (key: keyof WorkOrderDialogForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const id = workOrder.id;
  const isInspection = workOrder.type === 'INSPECTION';

  useEffect(() => {
    if (mode === 'assign' && canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [mode, canViewUsers]);

  const setAnswer = (index: number, change: Partial<ChecklistAnswer>) => setAnswers((current) => current.map((answer, position) => (position === index ? { ...answer, ...change } : answer)));

  async function confirm() {
    const text = form.text.trim();
    if (copy.textRequired && text.length < (mode === 'complete' ? 5 : 3)) return setError(`Please fill in: ${copy.textLabel.toLowerCase()}`);
    if (mode === 'assign' && !form.assigneeId) return setError('Choose who will do this job.');
    if (mode === 'complete') {
      if (form.labourHours === '' || !(Number(form.labourHours) >= 0)) return setError('Enter the hours of work (0 if none).');
      if (form.cost === '' || !(Number(form.cost) >= 0)) return setError('Enter the cost in pounds (0 if there was none).');
      if (isInspection && answers.some((answer) => !answer.result)) return setError('Mark every inspection item as passed or failed.');
    }
    setBusy(true);
    try {
      let updated: WorkOrderDetail;
      if (mode === 'assign') updated = await services.maintenance.assign(id, form.assigneeId, form.dueDate ? new Date(`${form.dueDate}T12:00:00Z`).toISOString() : undefined);
      else if (mode === 'hold') updated = await services.maintenance.hold(id, text);
      else if (mode === 'verify') updated = await services.maintenance.verify(id, text || undefined);
      else if (mode === 'reopen') updated = await services.maintenance.reopen(id, text);
      else if (mode === 'cancel') updated = await services.maintenance.cancel(id, text);
      else {
        updated = await services.maintenance.complete(id, {
          resolutionNotes: text,
          labourHours: Number(form.labourHours),
          cost: Number(form.cost),
          checklistResults: answers.filter((answer) => answer.result).map((answer) => ({ text: answer.text, result: answer.result, ...(answer.note.trim() ? { note: answer.note.trim() } : {}) })),
          ...(workOrder.assetInRepair ? { returnAssetToService: form.returnAssetToService } : {}),
        });
      }
      toast(copy.done);
      onDone(updated);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(600px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2>{copy.title}</h2>
        <p className="muted small-text" style={{ marginTop: 0 }}>{workOrder.reference} · {workOrder.title}</p>
        {mode === 'assign' ? (
          <>
            {canViewUsers ? <SelectField label="Who will do it?" value={form.assigneeId} onChange={set('assigneeId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Choose a person" required hint="Only people who can carry out maintenance in this home can be chosen." /> : <p className="muted">You cannot list people. Ask an administrator to assign this job.</p>}
            <TextField label="Finish by" type="date" value={form.dueDate} onChange={set('dueDate')} hint="Leave as it is to keep the date set by the priority." />
          </>
        ) : null}
        {copy.textLabel ? <TextAreaField label={copy.textLabel} value={form.text} onChange={set('text')} required={copy.textRequired} rows={3} /> : null}
        {mode === 'complete' ? (
          <>
            <div className="form-grid">
              <TextField label="Hours of work" type="number" value={form.labourHours} onChange={set('labourHours')} required hint="For example 1.5" />
              <TextField label="Cost (£)" type="number" value={form.cost} onChange={set('cost')} required hint="Parts and call-out. Enter 0 if none." />
            </div>
            {answers.length ? (
              <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
                <legend><strong>{isInspection ? 'Inspection items' : 'Checklist'}</strong></legend>
                {answers.map((answer, index) => (
                  <div key={`${answer.text}-${index}`} className="card" style={{ marginBottom: '.5rem' }}>
                    <div>{answer.text}</div>
                    <div className="row" style={{ gap: '.5rem', marginTop: '.5rem' }}>
                      <button type="button" className={`btn small ${answer.result === 'PASS' ? 'primary' : ''}`} aria-pressed={answer.result === 'PASS'} onClick={() => setAnswer(index, { result: 'PASS' })}>✓ Pass</button>
                      <button type="button" className={`btn small ${answer.result === 'FAIL' ? 'danger' : ''}`} aria-pressed={answer.result === 'FAIL'} onClick={() => setAnswer(index, { result: 'FAIL' })}>✕ Fail</button>
                    </div>
                    {answer.result === 'FAIL' ? <TextField label="What is wrong?" value={answer.note} onChange={(value) => setAnswer(index, { note: value })} /> : null}
                  </div>
                ))}
              </fieldset>
            ) : null}
            {workOrder.assetInRepair ? <CheckboxField label="The asset is working again: put it back in use" checked={form.returnAssetToService} onChange={(checked) => setForm((current) => ({ ...current, returnAssetToService: checked }))} /> : null}
          </>
        ) : null}
        {error ? <div className="alert r" role="alert">{error}</div> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
          <button type="button" className={`btn ${copy.tone}`} onClick={confirm} disabled={busy}>{busy ? 'Please wait…' : copy.button}</button>
        </div>
      </div>
    </div>
  );
}
