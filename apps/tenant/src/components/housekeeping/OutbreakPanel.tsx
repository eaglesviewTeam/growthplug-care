'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { IpcOutbreakCreated, IpcOutbreakDetail, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_OUTBREAK_FORM, OUTBREAK_TYPE_OPTIONS } from '../../constants/housekeeping';
import type { OutbreakForm } from '../../interfaces/housekeeping.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface OutbreakPanelProps {
  outbreak?: IpcOutbreakDetail;
  onClose: () => void;
  onSaved: (created: IpcOutbreakCreated | null, canOpen: boolean) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Raises a suspected outbreak, or updates the counts and measures. Only numbers of people are recorded, never names. */
export function OutbreakPanel({ outbreak, onClose, onSaved }: OutbreakPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState<OutbreakForm>(
    outbreak
      ? { careHomeId: outbreak.careHomeId, type: outbreak.type, title: outbreak.title, startedAt: outbreak.startedAt.slice(0, 10), area: outbreak.area ?? '', residentsAffected: String(outbreak.residentsAffected), staffAffected: String(outbreak.staffAffected), controlMeasures: outbreak.controlMeasures ?? '', isolationInPlace: outbreak.isolationInPlace, leadId: outbreak.leadId ?? '' }
      : { ...EMPTY_OUTBREAK_FORM, careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), startedAt: today() },
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const canView = usePermission('housekeeping:view', form.careHomeId || undefined);
  const set = (key: keyof OutbreakForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    const found = validateFields({ careHomeId: form.careHomeId, type: form.type, title: form.title }, { careHomeId: [rules.required('The care home')], type: [rules.required('The kind of infection')], title: [rules.minLength(3, 'A short description')] });
    const counts = [Number(form.residentsAffected), Number(form.staffAffected)];
    if (counts.some((count) => !Number.isInteger(count) || count < 0)) found['counts'] = 'Enter whole numbers, or 0.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { type: form.type, title: form.title.trim(), area: form.area.trim() || undefined, residentsAffected: counts[0], staffAffected: counts[1], controlMeasures: form.controlMeasures.trim() || undefined, isolationInPlace: form.isolationInPlace, leadId: form.leadId || undefined };
      if (outbreak) {
        await services.housekeeping.updateOutbreak(outbreak.id, body);
        toast('Outbreak updated.');
        onSaved(null, true);
      } else {
        const created = await services.housekeeping.createOutbreak({ ...body, careHomeId: form.careHomeId, startedAt: new Date(`${form.startedAt}T12:00:00Z`).toISOString() });
        toast(`Outbreak ${created.reference} raised. The home manager has been told.`);
        onSaved(created, canView);
      }
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={outbreak ? 'Update the outbreak' : 'Raise a suspected outbreak'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : outbreak ? 'Save changes' : 'Raise the alarm'}</button></>}
    >
      {outbreak ? null : <p className="muted small-text" style={{ marginTop: 0 }}>The home manager and infection control leads are told straight away. Do not write residents’ names here: only how many people are affected.</p>}
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" error={errors['careHomeId']} required disabled={!!outbreak} />
      <SelectField label="What kind of infection?" value={form.type} onChange={set('type')} options={OUTBREAK_TYPE_OPTIONS} placeholder="Choose one" error={errors['type']} required />
      <TextField label="What is happening?" value={form.title} onChange={set('title')} error={errors['title']} placeholder="e.g. Sickness on the first floor" required />
      <div className="form-grid">
        <TextField label="Where in the home" value={form.area} onChange={set('area')} placeholder="e.g. First floor" />
        {outbreak ? null : <TextField label="Started" type="date" value={form.startedAt} onChange={set('startedAt')} />}
      </div>
      <div className="form-grid">
        <TextField label="Residents affected" type="number" value={form.residentsAffected} onChange={set('residentsAffected')} />
        <TextField label="Staff affected" type="number" value={form.staffAffected} onChange={set('staffAffected')} error={errors['counts']} />
      </div>
      <CheckboxField label="People who are unwell are being kept apart (isolation)" checked={form.isolationInPlace} onChange={(checked) => setForm((current) => ({ ...current, isolationInPlace: checked }))} />
      <TextAreaField label="What has been done so far" value={form.controlMeasures} onChange={set('controlMeasures')} rows={4} />
      {canViewUsers ? <SelectField label="Who is leading the response" value={form.leadId} onChange={set('leadId')} options={people.map((person) => ({ value: person.id, label: person.displayName }))} placeholder="Not decided yet" /> : null}
    </SideSlider>
  );
}
