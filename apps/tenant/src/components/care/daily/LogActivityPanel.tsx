'use client';

import { useState } from 'react';
import { RadioGroupField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { OUTCOME_OPTIONS } from '../../../constants/care-daily';
import type { LogActivityPanelProps } from '../../../interfaces/care-daily.interface';
import { AiDraftButton } from '../../actions/AiDraftButton';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { NoteAssist } from './NoteAssist';

export function LogActivityPanel({ activity, residentName, residentId, date, onClose, onSaved }: LogActivityPanelProps) {
  const [outcome, setOutcome] = useState<string>(activity.recordedByName ? activity.state : 'DONE');
  const [note, setNote] = useState(activity.note ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careDaily.log(activity.id, { outcome, note, date });
      toast('Recorded.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <SideSlider title={activity.title} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>{residentName}{activity.dueTime ? ` · by ${activity.dueTime}` : ''}</p>
      {activity.instructions ? <p style={{ whiteSpace: 'pre-wrap' }}>{activity.instructions}</p> : null}
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <RadioGroupField label="What happened?" options={OUTCOME_OPTIONS} value={outcome} onChange={setOutcome} />
      <TextAreaField label={outcome === 'DONE' ? 'Notes (optional)' : 'Why was it not done?'} value={note} onChange={setNote} rows={4} required={outcome !== 'DONE'} />
      <AiDraftButton purpose="DAILY_NOTE" title={`Note for ${activity.title}`} existing={note} onDraft={setNote} />
      <NoteAssist text={note} residentId={residentId} maximumLength={2000} onAccept={setNote} />
    </SideSlider>
  );
}
