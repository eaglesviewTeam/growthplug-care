'use client';

import { useEffect, useState } from 'react';
import { ModalDialog, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { FRAMEWORK_ITEM_KIND_OPTIONS } from '../../constants/frameworks';
import type { FrameworkDetailsDialogProps } from '../../interfaces/framework.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

/** Adds a framework, or renames one and changes what its items are called. */
export function FrameworkDetailsDialog({ open, framework, onClose, onSaved }: FrameworkDetailsDialogProps) {
  const [form, setForm] = useState({ name: '', description: '', itemKind: 'STATEMENT', itemLabel: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(framework ? { name: framework.name, description: framework.description ?? '', itemKind: framework.itemKind, itemLabel: framework.itemLabel } : { name: '', description: '', itemKind: 'STATEMENT', itemLabel: '' });
  }, [open, framework]);

  async function save() {
    const found = validateFields(form, { name: [rules.required('A name'), rules.minLength(2, 'The name')], itemLabel: form.itemLabel ? [rules.minLength(2, 'The item name')] : [] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const details = { name: form.name.trim(), description: form.description.trim() || undefined, itemLabel: form.itemLabel.trim() || undefined };
      if (framework) {
        onSaved(await services.cqc.updateFramework(framework.id, details));
      } else {
        const created = await services.cqc.createFramework({ ...details, itemKind: form.itemKind });
        onSaved(await services.cqc.frameworks(), created.id);
      }
      toast(framework ? 'Saved.' : 'Framework added.');
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      title={framework ? 'Framework details' : 'Add a framework'}
      onClose={() => !busy && onClose()}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : framework ? 'Save changes' : 'Add framework'}</button></>}
    >
      <TextField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors['name']} placeholder="e.g. Our home standards" required />
      <TextAreaField label="Description" value={form.description} onChange={(description) => setForm({ ...form, description })} rows={3} />
      {framework ? null : <SelectField label="Items are" value={form.itemKind} onChange={(itemKind) => setForm({ ...form, itemKind })} options={FRAMEWORK_ITEM_KIND_OPTIONS} />}
      <TextField label="What one item is called" value={form.itemLabel} onChange={(itemLabel) => setForm({ ...form, itemLabel })} error={errors['itemLabel']} placeholder={form.itemKind === 'KLOE' ? 'e.g. KLOE' : 'e.g. Standard, Quality statement'} hint="Shown on buttons and in inspections, such as “Add standard”." />
    </ModalDialog>
  );
}
