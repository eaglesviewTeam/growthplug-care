'use client';

import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { CARE_NOTE_CATEGORY_OPTIONS } from '../../../constants/resident-health';
import type { CareNotePanelProps } from '../../../interfaces/resident-health.interface';
import { services } from '../../../lib/api';
import { useResidentOptions } from '../../../lib/useResidentOptions';
import { messageOf } from '../../../lib/validation';

/** Write a care note about a resident. Notes cannot be changed afterwards. */
export function CareNotePanel({ careHomeId, onClose, onSaved }: CareNotePanelProps) {
  const residents = useResidentOptions(careHomeId);
  const [residentId, setResidentId] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await services.careHealth.addNote({ residentId, category, body });
      toast('Note added.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Write a care note" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !residentId || !body.trim()}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <p className="muted small-text" style={{ marginTop: 0 }}>A note cannot be changed once it is saved. If something was wrong, write a new note.</p>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="stack">
        <SelectField label="Resident" value={residentId} onChange={setResidentId} options={residents.map((row) => ({ value: row.id, label: `${row.name} (${row.careHomeName})` }))} placeholder="Choose a resident" required />
        <SelectField label="About" value={category} onChange={setCategory} options={CARE_NOTE_CATEGORY_OPTIONS} />
        <TextAreaField label="Note" value={body} onChange={setBody} rows={5} required />
      </div>
    </SideSlider>
  );
}
