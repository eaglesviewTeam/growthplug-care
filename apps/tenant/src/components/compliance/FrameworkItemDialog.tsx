'use client';

import { useEffect, useState } from 'react';
import type { CqcDomain } from '@growthplug-care/shared-types';
import { ModalDialog, MultiSelectField, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_OPTIONS } from '../../constants/cqc';
import { FRAMEWORK_STATUS_CHOICES } from '../../constants/frameworks';
import type { FrameworkItemDialogProps, FrameworkItemForm } from '../../interfaces/framework.interface';
import { editableLines, joinLines } from '../../lib/framework-lines';
import { newId } from '../../lib/reorder';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { services } from '../../lib/api';
import { LineListEditor } from './LineListEditor';
import { QuestionListEditor } from './QuestionListEditor';
import { TagInput } from './TagInput';

const blank = (): FrameworkItemForm => ({ domains: [], reference: '', heading: '', description: '', questions: [], expectedOutcomes: [], evidenceRequirements: [], breachIndicators: [], regulationIds: [], status: 'DRAFT' });

/** Add or edit one item of a framework: its wording, key questions, assessment questions, outcomes, evidence and breach indicators. */
export function FrameworkItemDialog({ open, framework, existing, regulations, onClose, onSaved }: FrameworkItemDialogProps) {
  const [form, setForm] = useState<FrameworkItemForm>(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const isStatement = framework.itemKind === 'STATEMENT';
  const label = framework.itemLabel;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(existing ? {
      domains: existing.domains.length ? existing.domains : [existing.domain], reference: existing.reference, heading: 'title' in existing ? existing.title : existing.question,
      description: existing.description ?? '', questions: existing.assessmentQuestions.map((question) => ({ ...question, key: newId() })),
      expectedOutcomes: editableLines(existing.expectedOutcomes), evidenceRequirements: editableLines(existing.evidenceRequirements), breachIndicators: existing.breachIndicators,
      regulationIds: existing.regulations.map((entry) => entry.id), status: existing.status === 'ARCHIVED' ? 'PUBLISHED' : existing.status,
    } : blank());
  }, [open, existing]);

  const evidenceChoices = form.evidenceRequirements.map((line) => line.text.trim()).filter(Boolean);

  async function save() {
    const found = validateFields({ domains: form.domains.join(','), reference: form.reference, heading: form.heading }, {
      domains: [rules.required('At least one key question')], reference: [rules.required('A reference')], heading: [rules.required(isStatement ? 'The wording' : 'The question'), rules.minLength(2, 'It')],
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    const content = {
      domain: form.domains[0] as CqcDomain, domains: form.domains, reference: form.reference.trim(), description: form.description.trim() || undefined,
      assessmentQuestions: form.questions.filter((question) => question.text.trim()).map((question) => ({ text: question.text.trim(), yesPoints: question.yesPoints, noPoints: question.noPoints, evidencePoints: question.evidencePoints, evidenceRequirement: question.evidenceRequirement && evidenceChoices.includes(question.evidenceRequirement) ? question.evidenceRequirement : null })),
      expectedOutcomes: joinLines(form.expectedOutcomes.map((line) => line.text)), evidenceRequirements: joinLines(form.evidenceRequirements.map((line) => line.text)),
      breachIndicators: form.breachIndicators, regulationIds: form.regulationIds, status: form.status,
    };
    setBusy(true);
    try {
      if (isStatement) {
        const payload = { ...content, title: form.heading.trim() };
        onSaved(existing ? await services.cqc.updateQualityStatement(existing.id, payload) : await services.cqc.createQualityStatement({ ...payload, frameworkId: framework.id }));
      } else {
        const payload = { ...content, question: form.heading.trim() };
        onSaved(existing ? await services.cqc.updateKloe(existing.id, payload) : await services.cqc.createKloe({ ...payload, frameworkId: framework.id }));
      }
      toast(existing ? 'Saved.' : `${label} added.`);
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      wide
      open={open}
      title={`${existing ? 'Edit' : 'Add'} ${label.toLowerCase()}`}
      onClose={() => !busy && onClose()}
      footer={<><button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Add'}</button></>}
    >
      {existing?.status === 'PUBLISHED' ? <div className="alert b"><span>This item is published. Changing its wording makes a new version. Inspections already started keep the version they used.</span></div> : null}
      <div className="form-grid">
        <TextField label="Reference" value={form.reference} onChange={(value) => setForm({ ...form, reference: value })} error={errors['reference']} placeholder="e.g. S5" required />
        <MultiSelectField label="Key questions *" options={CQC_DOMAIN_OPTIONS} value={form.domains} onChange={(domains) => setForm({ ...form, domains })} error={errors['domains']} placeholder="Choose one or more" hint="The first one chosen is its main key question." />
      </div>
      <TextAreaField label={isStatement ? label : 'Question'} value={form.heading} onChange={(value) => setForm({ ...form, heading: value })} error={errors['heading']} rows={2} required />
      <TextAreaField label="Description" value={form.description} onChange={(value) => setForm({ ...form, description: value })} rows={3} />
      <QuestionListEditor questions={form.questions} onChange={(questions) => setForm({ ...form, questions })} evidenceChoices={evidenceChoices} />
      <LineListEditor label="Expected outcomes" hint="One outcome per row." lines={form.expectedOutcomes} onChange={(expectedOutcomes) => setForm({ ...form, expectedOutcomes })} addLabel="Add an outcome" />
      <LineListEditor label="Evidence required" hint="One piece of evidence per row. Questions can point at one of these." lines={form.evidenceRequirements} onChange={(evidenceRequirements) => setForm({ ...form, evidenceRequirements })} addLabel="Add evidence" />
      <TagInput label="Breach indicators" hint="What a breach can look like. Separate them with commas." tags={form.breachIndicators} onChange={(breachIndicators) => setForm({ ...form, breachIndicators })} />
      <MultiSelectField label="Related regulations" options={regulations.filter((entry) => entry.isActive).map((entry) => ({ value: entry.id, label: `${entry.reference} · ${entry.title}` }))} value={form.regulationIds} onChange={(regulationIds) => setForm({ ...form, regulationIds })} placeholder="Select regulations" />
      {existing?.status === 'ARCHIVED' ? null : <SelectField label="Status" value={form.status} onChange={(value) => setForm({ ...form, status: value })} options={FRAMEWORK_STATUS_CHOICES} hint="Only published items are used when an inspection starts." />}
    </ModalDialog>
  );
}
