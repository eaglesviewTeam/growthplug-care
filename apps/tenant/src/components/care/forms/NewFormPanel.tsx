'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SelectField, SideSlider, TextAreaField, TextField } from '@growthplug-care/shared-ui';
import { EMPTY_NEW_FORM, FORM_APPLICABILITY_OPTIONS } from '../../../constants/care-forms';
import type { NewFormPanelProps } from '../../../interfaces/care-form.interface';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { FormSettingsFields } from './FormSettingsFields';
import { AiDraftButton } from '../../actions/AiDraftButton';

export function NewFormPanel({ careHomeId, categories, onClose }: NewFormPanelProps) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_NEW_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: 'name' | 'categoryId' | 'description' | 'applicability') => (value: string) => setForm({ ...form, [key]: value });

  async function save() {
    setBusy(true);
    setError('');
    try {
      const created = await services.careForms.create({ ...form, approverId: form.approverId || undefined, ...(careHomeId ? { careHomeId } : {}) });
      router.push(`/care/forms/detail/?id=${created.id}`);
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  }

  return (
    <SideSlider title="New form" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !form.categoryId || form.name.trim().length < 3}>{busy ? 'Saving…' : 'Create and add questions'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <TextField label="Name" value={form.name} onChange={set('name')} required />
      <SelectField label="Category" value={form.categoryId} onChange={set('categoryId')} options={categories.map((category) => ({ value: category.id, label: category.name }))} placeholder="Choose a category" required />
      <SelectField label="Who is it for?" value={form.applicability} onChange={set('applicability')} options={FORM_APPLICABILITY_OPTIONS} />
      <FormSettingsFields value={form} onChange={(next) => setForm({ ...form, ...next })} />
      <TextAreaField label="Description (optional)" value={form.description} onChange={set('description')} rows={3} />
      <AiDraftButton purpose="FORM_DESCRIPTION" title={form.name} existing={form.description} onDraft={set('description')} adminOnly />
    </SideSlider>
  );
}
