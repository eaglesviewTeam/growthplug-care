'use client';

import { useState } from 'react';
import type { RegulatoryUpdateDetail } from '@growthplug-care/shared-types';
import { SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { EMPTY_REGULATORY_FORM } from '../../constants/intelligence';
import type { RegulatoryFormValues } from '../../interfaces/intelligence.interface';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields } from '../../lib/validation';

interface RegulatoryFormPanelProps {
  existing?: RegulatoryUpdateDetail;
  onClose: () => void;
  onSaved: (update: RegulatoryUpdateDetail) => void;
}

const dateOnly = (value: string | null | undefined) => (value ? value.slice(0, 10) : '');

/** Add or edit an update by hand. Nothing is fetched from the internet. */
export function RegulatoryFormPanel({ existing, onClose, onSaved }: RegulatoryFormPanelProps) {
  const [form, setForm] = useState<RegulatoryFormValues>(existing ? {
    title: existing.title, source: existing.source, sourceUrl: existing.sourceUrl ?? '', summary: existing.summary, body: existing.body ?? '',
    publishedAt: dateOnly(existing.publishedAt), effectiveDate: dateOnly(existing.effectiveDate),
  } : EMPTY_REGULATORY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof RegulatoryFormValues) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields({ ...form }, { title: [rules.minLength(3, 'The title')], source: [rules.required('The source')], summary: [rules.minLength(3, 'The summary')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    const payload = {
      title: form.title.trim(), source: form.source.trim(), summary: form.summary.trim(),
      ...(form.sourceUrl.trim() ? { sourceUrl: form.sourceUrl.trim() } : {}), ...(form.body.trim() ? { body: form.body.trim() } : {}),
      ...(form.publishedAt ? { publishedAt: form.publishedAt } : {}), ...(form.effectiveDate ? { effectiveDate: form.effectiveDate } : {}),
    };
    setBusy(true);
    try {
      const saved = existing ? await services.intelligence.regulatory.update(existing.id, payload) : await services.intelligence.regulatory.create(payload);
      toast(existing ? 'Update saved.' : 'Update added.');
      onSaved(saved);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={existing ? 'Edit this update' : 'Add a regulatory update'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <TextField label="Title" value={form.title} onChange={set('title')} error={errors['title']} required maxLength={200} />
      <TextField label="Where it came from" value={form.source} onChange={set('source')} error={errors['source']} required placeholder="e.g. Care Quality Commission" />
      <TextField label="Link (optional)" value={form.sourceUrl} onChange={set('sourceUrl')} placeholder="https://" />
      <TextAreaField label="Summary" value={form.summary} onChange={set('summary')} error={errors['summary']} required rows={3} maxLength={2000} hint="Two or three plain sentences about what changed." />
      <TextAreaField label="Full text (optional)" value={form.body} onChange={set('body')} rows={6} hint="Paste the wording. It helps find the requirements that may be affected." />
      <TextField label="Published" type="date" value={form.publishedAt} onChange={set('publishedAt')} />
      <TextField label="Takes effect" type="date" value={form.effectiveDate} onChange={set('effectiveDate')} />
    </SideSlider>
  );
}
