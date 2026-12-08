'use client';

import { useState } from 'react';
import { RadioGroupField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { AVAILABILITY_OPTIONS } from '../../constants/rota';
import type { AvailabilityPanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

export function AvailabilityPanel({ careHomeId, onClose, onSaved }: AvailabilityPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [home, setHome] = useState(careHomeId || (homes.length === 1 ? homes[0].id : ''));
  const [date, setDate] = useState('');
  const [answer, setAnswer] = useState('yes');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  async function save() {
    try {
      await services.rotaStaffing.setAvailability({ careHomeId: home, date, isAvailable: answer === 'yes', ...(note ? { note } : {}) });
      toast('Availability saved.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  }

  return (
    <SideSlider title="Give your availability" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={!home || !date}>Save</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Care home" value={home} onChange={setHome} options={homes.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose a home" required />
      <TextField label="Date" type="date" value={date} onChange={setDate} required />
      <RadioGroupField label="On that day" options={AVAILABILITY_OPTIONS} value={answer} onChange={setAnswer} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
    </SideSlider>
  );
}
