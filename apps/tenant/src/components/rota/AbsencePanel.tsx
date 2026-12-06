'use client';

import { useEffect, useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField, toast, type SelectOption } from '@growthplug-care/shared-ui';
import { ABSENCE_TYPE_OPTIONS } from '../../constants/rota';
import type { AbsencePanelProps } from '../../interfaces/rota.interface';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

export function AbsencePanel({ careHomeId, forOthers, onClose, onSaved }: AbsencePanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState({ careHomeId: careHomeId || (homes.length === 1 ? homes[0].id : ''), userId: '', type: 'ANNUAL', otherType: '', startsOn: '', endsOn: '', note: '' });
  const [staff, setStaff] = useState<SelectOption[]>([]);
  const [otherTypes, setOtherTypes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!form.careHomeId || !forOthers) return;
    services.rota.staff(form.careHomeId).then((rows) => setStaff(rows.map((row) => ({ value: row.id, label: row.name })))).catch((failure) => setError(messageOf(failure)));
    services.rotaStaffing.settings(form.careHomeId).then((settings) => setOtherTypes(settings.otherAbsenceTypes)).catch(() => setOtherTypes([]));
  }, [form.careHomeId, forOthers]);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const { userId, otherType, note, ...rest } = form;
      const saved = await services.rotaStaffing.addAbsence({ ...rest, ...(userId ? { userId } : {}), ...(rest.type === 'OTHER' ? { otherType } : {}), ...(note ? { note } : {}) });
      toast(saved.affectedShifts ? `Recorded. ${saved.affectedShifts} shifts need cover.` : 'Recorded.');
      onSaved();
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <SideSlider title={forOthers ? 'Record an absence' : 'Request leave or report sickness'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !form.careHomeId || !form.startsOn || !form.endsOn || (forOthers && !form.userId)}>{busy ? 'Saving…' : 'Send'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />
      {forOthers ? <SelectField label="Staff member" value={form.userId} onChange={set('userId')} options={staff} placeholder="Choose a person" required /> : null}
      <SelectField label="Kind of absence" value={form.type} onChange={set('type')} options={ABSENCE_TYPE_OPTIONS} />
      {form.type === 'OTHER' ? (otherTypes.length ? <SelectField label="Which one" value={form.otherType} onChange={set('otherType')} options={otherTypes.map((value) => ({ value, label: value }))} placeholder="Choose" required /> : <TextField label="Which one" value={form.otherType} onChange={set('otherType')} required />) : null}
      <TextField label="First day" type="date" value={form.startsOn} onChange={set('startsOn')} required />
      <TextField label="Last day" type="date" value={form.endsOn} onChange={set('endsOn')} required />
      <TextAreaField label="Note (optional)" value={form.note} onChange={set('note')} rows={3} hint="There is no need to give medical detail." />
    </SideSlider>
  );
}
