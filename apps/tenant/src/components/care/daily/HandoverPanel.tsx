'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { CheckboxField, SelectField, SideSlider, TextAreaField, toast, type SelectOption } from '@growthplug-care/shared-ui';
import type { HandoverPanelProps } from '../../../interfaces/rota.interface';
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
  const [error, setError] = useState('');

  useEffect(() => {
    setResidentId('');
    if (home) services.care.residents({ ...OPTIONS_QUERY, careHomeId: home }).then((result) => setResidents(result.data.map((row) => ({ value: row.id, label: row.name })))).catch(() => setResidents([]));
  }, [home]);

  async function save() {
    try {
      await services.rota.writeHandover({ careHomeId: home, note, isImportant: important, ...(residentId ? { residentId } : {}) });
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
      <TextAreaField label="What does the next shift need to know?" value={note} onChange={setNote} rows={6} required />
      <NoteAssist text={note} residentId={residentId || undefined} onAccept={setNote} />
      <CheckboxField label="Mark as important" checked={important} onChange={setImportant} />
    </SideSlider>
  );
}
