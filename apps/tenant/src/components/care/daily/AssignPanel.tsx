'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import { MultiSelectField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { SelectOption } from '@growthplug-care/shared-ui';
import type { AssignPanelProps } from '../../../interfaces/care-daily.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

export function AssignPanel({ careHomeId, onClose, onSaved }: AssignPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [home, setHome] = useState(careHomeId);
  const [userId, setUserId] = useState('');
  const [residentIds, setResidentIds] = useState<string[]>([]);
  const [endsOn, setEndsOn] = useState('');
  const [carers, setCarers] = useState<SelectOption[]>([]);
  const [residents, setResidents] = useState<SelectOption[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setUserId('');
    setResidentIds([]);
    if (!home) return;
    services.careDaily.carers(home).then((rows) => setCarers(rows.map((row) => ({ value: row.id, label: row.name })))).catch((failure) => setError(messageOf(failure)));
    services.care.residents({ ...OPTIONS_QUERY, careHomeId: home }).then((result) => setResidents(result.data.map((row) => ({ value: row.id, label: `${row.name} (${row.reference})` })))).catch((failure) => setError(messageOf(failure)));
  }, [home]);

  async function save() {
    try {
      const { assigned } = await services.careDaily.assign({ userId, residentIds, ...(endsOn ? { endsOn } : {}) });
      toast(assigned ? `${assigned} assigned.` : 'They already had these residents.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Assign residents" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={!userId || !residentIds.length}>Assign</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Care home" value={home} onChange={setHome} options={homes.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose a home" required />
      <SelectField label="Staff member" value={userId} onChange={setUserId} options={carers} placeholder="Choose a person" required />
      <MultiSelectField label="Residents" options={residents} value={residentIds} onChange={setResidentIds} />
      <TextField label="Until (leave blank for no end date)" type="date" value={endsOn} onChange={setEndsOn} />
    </SideSlider>
  );
}
