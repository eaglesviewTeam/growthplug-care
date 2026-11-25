'use client';

import { useState } from 'react';
import type { MenuDetail } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import type { MenuForm } from '../../interfaces/catering.interface';
import { services } from '../../lib/api';
import { useOrganisationPermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

interface MenuPanelProps {
  onClose: () => void;
  onCreated: (menu: MenuDetail) => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Starts a draft menu. Fill in the dishes on the next screen, then publish it. */
export function MenuPanel({ onClose, onCreated }: MenuPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const canForAllHomes = useOrganisationPermission('catering:create');
  const [form, setForm] = useState<MenuForm>({ name: '', careHomeId: contextHomeId || (homes.length === 1 ? homes[0].id : ''), startDate: today(), endDate: '', cycleWeeks: '1' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof MenuForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields({ name: form.name, startDate: form.startDate }, { name: [rules.minLength(2, 'The menu name')], startDate: [rules.required('The start date')] });
    if (!form.careHomeId && !canForAllHomes) found['careHomeId'] = 'Choose a care home.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const menu = await services.catering.createMenu({ name: form.name.trim(), careHomeId: form.careHomeId || undefined, startDate: new Date(`${form.startDate}T00:00:00Z`).toISOString(), endDate: form.endDate ? new Date(`${form.endDate}T00:00:00Z`).toISOString() : undefined, cycleWeeks: Number(form.cycleWeeks) });
      toast('Menu created. Add the dishes next.');
      onCreated(menu);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="New menu" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Create menu'}</button></>}>
      <TextField label="Menu name" value={form.name} onChange={set('name')} error={errors['name']} placeholder="e.g. Winter menu" required />
      <SelectField label="Which home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder={canForAllHomes ? 'All homes' : 'Choose a home'} error={errors['careHomeId']} hint="A menu for one home replaces an all-homes menu in that home." />
      <div className="form-grid">
        <TextField label="Starts" type="date" value={form.startDate} onChange={set('startDate')} error={errors['startDate']} required />
        <TextField label="Ends (optional)" type="date" value={form.endDate} onChange={set('endDate')} />
      </div>
      <SelectField label="How many weeks before it repeats" value={form.cycleWeeks} onChange={set('cycleWeeks')} options={[1, 2, 3, 4, 5, 6].map((weeks) => ({ value: String(weeks), label: `${weeks} week${weeks === 1 ? '' : 's'}` }))} />
    </SideSlider>
  );
}
