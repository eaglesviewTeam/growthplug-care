'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { ComplaintDetail, UserView } from '@growthplug-care/shared-types';
import { SelectField, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { COMMUNICATION_CHANNEL_OPTIONS, COMMUNICATION_DIRECTION_OPTIONS, COMPLAINT_OUTCOME_OPTIONS, EMPTY_STEP_FORM, STEP_COPY } from '../../constants/complaints';
import type { ComplaintStepForm, ComplaintStepMode } from '../../interfaces/complaint.interface';
import { AiDraftButton } from '../actions/AiDraftButton';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

interface ComplaintStepDialogProps {
  complaint: ComplaintDetail;
  mode: ComplaintStepMode;
  onClose: () => void;
  onDone: () => void;
}

const asIso = (value: string) => (value ? new Date(value).toISOString() : undefined);

/** One dialog for every workflow step; each step asks only for what the server needs. */
export function ComplaintStepDialog({ complaint, mode, onClose, onDone }: ComplaintStepDialogProps) {
  const copy = STEP_COPY[mode];
  const [form, setForm] = useState<ComplaintStepForm>({ ...EMPTY_STEP_FORM, handlerId: complaint.handlerId ?? '', text: mode === 'respond' ? (complaint.investigationDetails ?? '') : '' });
  const [people, setPeople] = useState<UserView[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canViewUsers = usePermission('user:view');
  const set = (key: keyof ComplaintStepForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const id = complaint.id;

  useEffect(() => {
    if (mode === 'assign' && canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [mode, canViewUsers]);

  async function confirm() {
    const text = form.text.trim();
    if (copy.textRequired && text.length < 5) return setError(`Please fill in: ${copy.textLabel.toLowerCase()}`);
    if (mode === 'assign' && !form.handlerId) return setError('Choose who will handle this complaint.');
    if (mode === 'respond' && form.secondText.trim().length < 10) return setError('Write what you told the complainant.');
    if (mode === 'resolve' && !form.outcome) return setError('Choose the outcome.');
    setBusy(true);
    try {
      if (mode === 'acknowledge') await services.complaints.acknowledge(id, { acknowledgedAt: asIso(form.when), channel: form.channel, summary: text || undefined });
      else if (mode === 'assign') await services.complaints.assign(id, form.handlerId);
      else if (mode === 'investigate') await services.complaints.investigate(id, { investigationDetails: text || undefined });
      else if (mode === 'respond') await services.complaints.respond(id, { investigationDetails: text, response: form.secondText.trim(), channel: form.channel, sentAt: asIso(form.when) });
      else if (mode === 'resolve') await services.complaints.resolve(id, { resolution: text, outcome: form.outcome });
      else if (mode === 'close') await services.complaints.close(id, text || undefined);
      else if (mode === 'reopen') await services.complaints.reopen(id, text);
      else await services.complaints.addCommunication(id, { direction: form.direction, channel: form.channel, summary: text, occurredAt: asIso(form.when) });
      toast(copy.done);
      onDone();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  const showChannel = mode === 'acknowledge' || mode === 'respond' || mode === 'communication';
  const showWhen = showChannel;
  const textRows = mode === 'respond' ? 4 : 3;

  return (
    <div className="overlay center" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={copy.title} style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h2>{copy.title}</h2>
        {mode === 'assign' ? (
          canViewUsers ? <SelectField label="Handler" value={form.handlerId} onChange={set('handlerId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Choose a person" required hint="Only people who can edit complaints in this home can be chosen." /> : <p className="muted">You cannot list people. Ask an administrator to assign a handler.</p>
        ) : null}
        {mode === 'communication' ? <SelectField label="Direction" value={form.direction} onChange={set('direction')} options={COMMUNICATION_DIRECTION_OPTIONS} /> : null}
        {copy.textLabel ? <TextAreaField label={copy.textLabel} value={form.text} onChange={set('text')} required={copy.textRequired} rows={textRows} /> : null}
        {copy.secondLabel ? <TextAreaField label={copy.secondLabel} value={form.secondText} onChange={set('secondText')} required rows={4} /> : null}
        {mode === 'respond' ? <AiDraftButton purpose="FEEDBACK_RESPONSE" title={`Reply to: ${complaint.description}`.slice(0, 200)} existing={[form.secondText, `What was found out: ${form.text}`].join('\n\n').slice(0, 2000)} onDraft={set('secondText')} /> : null}
        {mode === 'resolve' ? <SelectField label="Outcome" value={form.outcome} onChange={set('outcome')} options={COMPLAINT_OUTCOME_OPTIONS} placeholder="Choose one" required /> : null}
        {showChannel ? <SelectField label="How" value={form.channel} onChange={set('channel')} options={COMMUNICATION_CHANNEL_OPTIONS} /> : null}
        {showWhen ? (
          <div className="field">
            <label htmlFor="complaint-step-when">When</label>
            <input id="complaint-step-when" type="datetime-local" value={form.when} max={new Date().toISOString().slice(0, 16)} onChange={(event) => set('when')(event.target.value)} />
            <span className="hint">Leave empty for now</span>
          </div>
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
