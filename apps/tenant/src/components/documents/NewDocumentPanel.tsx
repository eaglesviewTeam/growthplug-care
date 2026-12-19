'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useRef, useState } from 'react';
import type { DocumentCategoryView, DocumentDetail, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ACCEPTED_DOCUMENT_TYPES, CONFIDENTIALITY_OPTIONS, DOCUMENT_KIND_OPTIONS, EMPTY_DOCUMENT_FORM } from '../../constants/documents';
import type { NewDocumentForm } from '../../interfaces/document.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { AudienceFields, audienceFromForm } from './AudienceFields';
import { AiDraftButton } from '../actions/AiDraftButton';

interface NewDocumentPanelProps {
  onClose: () => void;
  onCreated: (document: DocumentDetail) => void;
}

/** Adds a document with its first file, as a draft. */
export function NewDocumentPanel({ onClose, onCreated }: NewDocumentPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<NewDocumentForm>(EMPTY_DOCUMENT_FORM);
  const [categories, setCategories] = useState<DocumentCategoryView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof NewDocumentForm>(key: Key) => (value: NewDocumentForm[Key]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.documents.categories.list().then((rows) => { setCategories(rows.filter((row) => row.isActive)); }).catch(() => undefined);
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    const file = fileInput.current?.files?.[0];
    const found = validateFields({ title: form.title, categoryId: form.categoryId }, { title: [rules.required('A title'), rules.minLength(3, 'The title')], categoryId: [rules.required('A category')] });
    if (!file) found['file'] = 'Choose the file to upload.';
    setErrors(found);
    if (Object.keys(found).length || !file) return;
    const body = new FormData();
    body.append('title', form.title.trim());
    body.append('categoryId', form.categoryId);
    body.append('kind', form.kind);
    body.append('confidentiality', form.confidentiality);
    body.append('requiresAcknowledgement', String(form.requiresAcknowledgement));
    body.append('mustReadToEnd', String(form.requiresAcknowledgement && form.mustReadToEnd));
    if (form.description.trim()) body.append('description', form.description.trim());
    if (form.careHomeId) body.append('careHomeId', form.careHomeId);
    if (form.ownerId) body.append('ownerId', form.ownerId);
    if (form.reviewFrequencyMonths) body.append('reviewFrequencyMonths', form.reviewFrequencyMonths);
    if (form.versionLabel.trim()) body.append('versionLabel', form.versionLabel.trim());
    if (form.changeSummary.trim()) body.append('changeSummary', form.changeSummary.trim());
    if (form.effectiveDate) body.append('effectiveDate', form.effectiveDate);
    if (form.reviewDate) body.append('reviewDate', form.reviewDate);
    if (form.expiryDate) body.append('expiryDate', form.expiryDate);
    if (form.requiresAcknowledgement) {
      body.append('acknowledgementDueDays', form.acknowledgementDueDays || '14');
      body.append('audience', JSON.stringify(audienceFromForm(form)));
    }
    body.append('file', file);
    setBusy(true);
    try {
      const created = await services.documents.create(body);
      toast('Document added as a draft.');
      onCreated(created);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title="Add a document"
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Uploading…' : 'Add document'}</button></>}
    >
      <TextField label="Title" value={form.title} onChange={set('title')} error={errors['title']} required placeholder="e.g. Infection prevention and control policy" />
      <div className="form-grid">
        <SelectField label="Type" value={form.kind} onChange={set('kind')} options={DOCUMENT_KIND_OPTIONS} />
        <SelectField label="Category" value={form.categoryId} onChange={set('categoryId')} placeholder="Choose…" options={categories.map((category) => ({ value: category.id, label: category.name }))} error={errors['categoryId']} required />
      </div>
      <div className="field">
        <label htmlFor="document-file">File *</label>
        <input id="document-file" ref={fileInput} type="file" accept={ACCEPTED_DOCUMENT_TYPES} onChange={(event) => setFileName(event.target.files?.[0]?.name ?? '')} aria-invalid={!!errors['file']} />
        <span className="hint">PDF, Word, Excel, text or a photo. Up to 15 MB.{fileName ? ` Chosen: ${fileName}` : ''}</span>
        {errors['file'] ? <span className="error" role="alert">{errors['file']}</span> : null}
      </div>
      <TextAreaField label="What is it for?" value={form.description} onChange={set('description')} rows={3} />
      <AiDraftButton purpose="DOCUMENT_DESCRIPTION" title={form.title} existing={form.description} onDraft={set('description')} adminOnly />
      <SelectField label="Applies to" value={form.careHomeId} onChange={set('careHomeId')} options={[{ value: '', label: 'The whole organisation' }, ...homes.map((home) => ({ value: home.id, label: home.name }))]} hint="Choose one home for a document that only applies there." />
      {people.length ? <SelectField label="Owner" value={form.ownerId} onChange={set('ownerId')} placeholder="Me" options={people.map((person) => ({ value: person.id, label: person.displayName }))} hint="The person responsible for keeping it up to date." /> : null}
      <SelectField label="Who can open it" value={form.confidentiality} onChange={set('confidentiality')} options={CONFIDENTIALITY_OPTIONS} />
      <div className="form-grid">
        <TextField label="Version label" value={form.versionLabel} onChange={set('versionLabel')} hint="Leave empty for 1.0" />
        <TextField label="Review every (months)" type="number" value={form.reviewFrequencyMonths} onChange={set('reviewFrequencyMonths')} />
      </div>
      <TextField label="What this version covers" value={form.changeSummary} onChange={set('changeSummary')} />
      <AiDraftButton purpose="DOCUMENT_CHANGE_SUMMARY" title={form.title} existing={form.changeSummary} onDraft={set('changeSummary')} adminOnly />
      <div className="form-grid">
        <TextField label="Comes into effect" type="date" value={form.effectiveDate} onChange={set('effectiveDate')} />
        <TextField label="Next review" type="date" value={form.reviewDate} onChange={set('reviewDate')} hint="Worked out from the review cycle if empty" />
      </div>
      <TextField label="Expires on" type="date" value={form.expiryDate} onChange={set('expiryDate')} hint="Only for things like certificates" />
      <CheckboxField label="Staff must read and acknowledge this" checked={form.requiresAcknowledgement} onChange={set('requiresAcknowledgement')} />
      {form.requiresAcknowledgement ? (
        <>
          <CheckboxField label="Staff must read to the end before they can acknowledge" checked={form.mustReadToEnd} onChange={set('mustReadToEnd')} />
          <TextField label="Days to acknowledge" type="number" value={form.acknowledgementDueDays} onChange={set('acknowledgementDueDays')} />
          <AudienceFields value={form} onChange={(audience) => setForm((current) => ({ ...current, ...audience }))} forHome={!!form.careHomeId} />
        </>
      ) : null}
    </SideSlider>
  );
}
