'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, toast, type SelectOption } from '@growthplug-care/shared-ui';
import type { HandoverPanelProps } from '../../../interfaces/rota.interface';
import { AiDraftButton } from '../../actions/AiDraftButton';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';
import { NoteAssist } from './NoteAssist';

export function HandoverPanel({ careHomeId, onClose, onSaved }: HandoverPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [home, setHome] = useState(careHomeId || (homes.length === 1 ? homes[0].id : ''));
  const [residentId, setResidentId] = useState('');
  const [note, setNote] = useState('');
  const [important, setImportant] = useState(false);
  const [residents, setResidents] = useState<SelectOption[]>([]);
  const [attended, setAttended] = useState<string[]>([]);
  const toggleAttended = (id: string) => setAttended((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  const [error, setError] = useState('');

  useEffect(() => {
    setResidentId('');
    setAttended([]);
    if (home) services.care.residents({ ...OPTIONS_QUERY, careHomeId: home }).then((result) => setResidents(result.data.map((row) => ({ value: row.id, label: row.name })))).catch(() => setResidents([]));
  }, [home]);

  async function save() {
    try {
      await services.rota.writeHandover({ careHomeId: home, note, isImportant: important, ...(attended.length ? { attendedResidentIds: attended } : {}), ...(residentId ? { residentId } : {}) });
      toast('Added to the handover.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Add a handover note" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={!home || note.trim().length < 3}>Save</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Care home" value={home} onChange={setHome} options={homes.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose a home" required />
      <SelectField label="About" value={residentId} onChange={setResidentId} options={[{ value: '', label: 'The whole home' }, ...residents]} />
      {residents.length ? (
        <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
          <legend style={{ fontWeight: 600 }}>Residents you cared for this shift</legend>
          <p className="muted small-text" style={{ margin: '.2rem 0 .5rem' }}>The next shift can open each one to see their last activities. {attended.length ? `${attended.length} chosen.` : ''}</p>
          <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
            {residents.map((resident) => (
              <button key={resident.value} type="button" className={`btn small${attended.includes(resident.value) ? ' primary' : ''}`} aria-pressed={attended.includes(resident.value)} onClick={() => toggleAttended(resident.value)}>{resident.label}</button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <TextAreaField label="What does the next shift need to know?" value={note} onChange={setNote} rows={6} required />
      <AiDraftButton purpose="HANDOVER_NOTE" title={residentId ? `Handover about ${residents.find((entry) => entry.value === residentId)?.label ?? 'a resident'}` : 'Handover for the whole home'} existing={note} onDraft={setNote} />
      <NoteAssist text={note} residentId={residentId || undefined} onAccept={setNote} />
      <CheckboxField label="Mark as important" checked={important} onChange={setImportant} />
    </SideSlider>
  );
}
