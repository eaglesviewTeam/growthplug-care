'use client';

import { useEffect, useState } from 'react';
import type { DocumentCategoryView, DocumentDetail } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface EditDocumentPanelProps {
  document: DocumentDetail;
  onClose: () => void;
  onSaved: (document: DocumentDetail) => void;
}

const dateOnly = (value: string | null): string => (value ? value.slice(0, 10) : '');

/** Corrects a document's name, description, category, review rhythm and dates without uploading a new version. */
export function EditDocumentPanel({ document, onClose, onSaved }: EditDocumentPanelProps) {
  const [categories, setCategories] = useState<DocumentCategoryView[]>([]);
  const [form, setForm] = useState({
    title: document.title,
    description: document.description ?? '',
    categoryId: document.categoryId,
    reviewFrequencyMonths: document.reviewFrequencyMonths ? String(document.reviewFrequencyMonths) : '',
    effectiveDate: dateOnly(document.effectiveDate),
    reviewDate: dateOnly(document.reviewDate),
    expiryDate: dateOnly(document.expiryDate),
    requiresAcknowledgement: document.requiresAcknowledgement,
    mustReadToEnd: document.mustReadToEnd,
    acknowledgementDueDays: String(document.acknowledgementDueDays),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof typeof form>(key: Key) => (value: (typeof form)[Key]) => setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => { services.documents.categories.list().then(setCategories).catch(() => undefined); }, []);

  async function save() {
    if (form.title.trim().length < 3) return setError('Give the document a name of at least 3 letters.');
    const frequency = form.reviewFrequencyMonths.trim() ? Number(form.reviewFrequencyMonths) : null;
    if (frequency !== null && !(Number.isInteger(frequency) && frequency >= 1 && frequency <= 120)) return setError('Review every: enter a whole number of months from 1 to 120, or leave it empty.');
    setBusy(true);
    try {
      const updated = await services.documents.update(document.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        categoryId: form.categoryId,
        ...(frequency !== null ? { reviewFrequencyMonths: frequency } : {}),
        // An empty date clears it.
        effectiveDate: form.effectiveDate, reviewDate: form.reviewDate, expiryDate: form.expiryDate,
        requiresAcknowledgement: form.requiresAcknowledgement,
        mustReadToEnd: form.mustReadToEnd,
        acknowledgementDueDays: Number(form.acknowledgementDueDays) || document.acknowledgementDueDays,
      });
      toast('Document updated.');
      onSaved(updated);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Edit document details" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <p className="muted" style={{ marginTop: 0 }}>To change the file itself, add a new version instead. The dates below belong to the version people are reading now.</p>
      <TextField label="Name" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={3} />
      <SelectField label="Category" value={form.categoryId} onChange={set('categoryId')} options={categories.filter((category) => category.isActive || category.id === document.categoryId).map((category) => ({ value: category.id, label: category.name }))} />
      <TextField label="Review every (months)" type="number" value={form.reviewFrequencyMonths} onChange={set('reviewFrequencyMonths')} hint="For example 6 for a policy staff must read twice a year." />
      <div className="form-grid">
        <TextField label="Comes into effect" type="date" value={form.effectiveDate} onChange={set('effectiveDate')} />
        <TextField label="Next review" type="date" value={form.reviewDate} onChange={set('reviewDate')} />
        <TextField label="Expires" type="date" value={form.expiryDate} onChange={set('expiryDate')} />
      </div>
      <CheckboxField label="Staff must read and acknowledge this" checked={form.requiresAcknowledgement} onChange={set('requiresAcknowledgement')} />
      {form.requiresAcknowledgement ? <CheckboxField label="They must scroll to the end before they can take the quiz" checked={form.mustReadToEnd} onChange={set('mustReadToEnd')} /> : null}
      {form.requiresAcknowledgement ? <TextField label="Days to acknowledge" type="number" value={form.acknowledgementDueDays} onChange={set('acknowledgementDueDays')} /> : null}
    </SideSlider>
  );
}
