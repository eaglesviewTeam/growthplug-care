'use client';

import { useEffect, useState } from 'react';
import type { KloeView, QualityStatementView, RegulationView } from '@growthplug-care/shared-types';
import { ModalDialog, MultiSelectField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_OPTIONS } from '../../constants/cqc';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

type Kind = 'STATEMENT' | 'KLOE';
type Existing = QualityStatementView | KloeView;

const STATUS_CHOICES = [{ value: 'DRAFT', label: 'Draft' }, { value: 'PUBLISHED', label: 'Published' }];

interface Props {
  open: boolean;
  kind: Kind;
  frameworkId: string;
  /** The item being edited; empty to add a new one. */
  existing: Existing | null;
  regulations: RegulationView[];
  onClose: () => void;
  /** Called with the refreshed list for that kind. */
  onSaved: (kind: Kind, list: Array<QualityStatementView | KloeView>) => void;
}

const blank = { domain: '', reference: '', heading: '', description: '', questions: '', expectedOutcomes: '', evidenceRequirements: '', regulationIds: [] as string[], status: 'DRAFT' };

/** Add or edit a quality statement or KLOE, including its assessment questions, outcomes and related regulations. */
export function FrameworkItemDialog({ open, kind, frameworkId, existing, regulations, onClose, onSaved }: Props) {
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const isStatement = kind === 'STATEMENT';

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(existing ? {
      domain: existing.domain, reference: existing.reference, heading: 'title' in existing ? existing.title : existing.question, description: existing.description ?? '',
      questions: existing.assessmentQuestions.join('\n'), expectedOutcomes: existing.expectedOutcomes ?? '', evidenceRequirements: existing.evidenceRequirements ?? '',
      regulationIds: existing.regulations.map((entry) => entry.id), status: existing.status === 'ARCHIVED' ? 'PUBLISHED' : existing.status,
    } : blank);
  }, [open, existing]);

  async function save() {
    const found = validateFields({ domain: form.domain, reference: form.reference, heading: form.heading }, { domain: [rules.required('A domain')], reference: [rules.required('A reference')], heading: [rules.required(isStatement ? 'A title' : 'The question'), rules.minLength(3, 'It')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    const content = {
      description: form.description || undefined, expectedOutcomes: form.expectedOutcomes || undefined, evidenceRequirements: form.evidenceRequirements || undefined,
      assessmentQuestions: form.questions.split('\n').map((line) => line.trim()).filter(Boolean), regulationIds: form.regulationIds,
    };
    setBusy(true);
    try {
      if (isStatement) {
        const payload = { ...content, domain: form.domain, reference: form.reference, title: form.heading, status: form.status };
        onSaved(kind, existing ? await services.cqc.updateQualityStatement(existing.id, payload) : await services.cqc.createQualityStatement({ ...payload, frameworkId }));
      } else {
        const payload = { ...content, domain: form.domain, reference: form.reference, question: form.heading, status: form.status };
        onSaved(kind, existing ? await services.cqc.updateKloe(existing.id, payload) : await services.cqc.createKloe({ ...payload, frameworkId }));
      }
      toast(existing ? 'Saved.' : isStatement ? 'Quality statement added.' : 'KLOE added.');
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const published = existing?.status === 'PUBLISHED';
  return (
    <ModalDialog
      wide
      open={open}
      title={`${existing ? 'Edit' : 'Add'} ${isStatement ? 'a quality statement' : 'a KLOE'}`}
      onClose={() => !busy && onClose()}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Add'}</button></>}
    >
      {published ? <div className="alert b"><span>This item is published. Changing its wording makes a new version. Assessments already started keep the version they used.</span></div> : null}
      <div className="form-grid">
        <SelectField label="Domain" value={form.domain} onChange={(value) => setForm({ ...form, domain: value })} error={errors['domain']} placeholder="Choose…" options={CQC_DOMAIN_OPTIONS} required />
        <TextField label="Reference" value={form.reference} onChange={(value) => setForm({ ...form, reference: value })} error={errors['reference']} placeholder="e.g. S5" required />
      </div>
      {isStatement
        ? <TextField label="Name" value={form.heading} onChange={(value) => setForm({ ...form, heading: value })} error={errors['heading']} required />
        : <TextAreaField label="Question" value={form.heading} onChange={(value) => setForm({ ...form, heading: value })} error={errors['heading']} rows={2} required />}
      <TextAreaField label="Description" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={2} />
      <TextAreaField label="Assessment questions" value={form.questions} onChange={(value) => setForm({ ...form, questions: value })} rows={4} hint="One question per line. Assessors answer these." />
      <TextAreaField label="Expected outcomes" value={form.expectedOutcomes} onChange={(value) => setForm({ ...form, expectedOutcomes: value })} rows={2} />
      <TextAreaField label="Related evidence requirements" value={form.evidenceRequirements} onChange={(value) => setForm({ ...form, evidenceRequirements: value })} rows={2} />
      <MultiSelectField label="Related regulations" options={regulations.filter((entry) => entry.isActive).map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.title}` }))} value={form.regulationIds} onChange={(regulationIds) => setForm({ ...form, regulationIds })} placeholder="Select regulations" />
      {existing?.status === 'ARCHIVED' ? null : <SelectField label="Status" value={form.status} onChange={(value) => setForm({ ...form, status: value })} options={STATUS_CHOICES} hint="Only published items are used when an assessment starts." />}
    </ModalDialog>
  );
}
