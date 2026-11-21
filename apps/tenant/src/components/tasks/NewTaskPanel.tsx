'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

export function NewTaskPanel({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { homes, careHomeId } = useCareHomeStore();
  const canAssign = usePermission('task:assign');
  const canListUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState({ title: '', description: '', careHomeId, assigneeId: '', dueDate: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canAssign && canListUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data)).catch(() => undefined);
  }, [canAssign, canListUsers]);

  async function save() {
    const found = validateFields(form, { title: [rules.required('A title')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await services.tasks.create({ ...form, careHomeId: form.careHomeId || undefined, assigneeId: form.assigneeId || undefined, dueDate: form.dueDate || undefined, description: form.description || undefined });
      toast('Task added.');
      onCreated();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Add a task"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Add task'}</button></>}
    >
      <TextField label="What needs doing?" value={form.title} onChange={set('title')} error={errors['title']} required />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} />
      <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} placeholder="Not for a particular home" options={homes.map((home) => ({ value: home.id, label: home.name }))} />
      {people.length ? <SelectField label="Give it to" value={form.assigneeId} onChange={set('assigneeId')} placeholder="Me" options={people.map((person) => ({ value: person.id, label: person.displayName }))} /> : null}
      <TextField label="Due date" type="date" value={form.dueDate} onChange={set('dueDate')} />
    </SideSlider>
  );
}
