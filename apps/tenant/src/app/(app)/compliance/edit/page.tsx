'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { ComplianceCategoryView } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CqcMappingFields } from '../../../../components/compliance/CqcMappingFields';
import { FREQUENCY_OPTIONS, SOURCE_OPTIONS } from '../../../../constants/compliance';
import { RISK_LEVEL_OPTIONS } from '../../../../constants/list-filters';
import type { CqcMappingState } from '../../../../interfaces/cqc.interface';
import type { RequirementEditState } from '../../../../interfaces/compliance.interface';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { useRegulations } from '../../../../lib/useRegulations';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';

function EditRequirement() {
  const router = useRouter();
  const requirementId = useSearchParams().get('id') ?? '';
  const canEdit = usePermission('compliance:edit');
  const { suggestions: regulationSuggestions, match: matchRegulation } = useRegulations();
  const [categories, setCategories] = useState<ComplianceCategoryView[]>([]);
  const [form, setForm] = useState<RequirementEditState | null>(null);
  const [problem, setProblem] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.compliance.categories().then((rows) => setCategories(rows.filter((row) => row.isActive))).catch(() => undefined);
    if (!requirementId) { setProblem('No requirement was chosen.'); return; }
    services.compliance.requirement(requirementId)
      .then((requirement) => setForm({
        title: requirement.title, categoryId: requirement.categoryId, description: requirement.description ?? '', source: requirement.source,
        sourceReference: requirement.sourceReference ?? '', frequency: requirement.frequency, riskLevel: requirement.riskLevel,
        evidenceRequired: requirement.evidenceRequired ?? '', notes: requirement.notes ?? '',
        cqcDomains: requirement.cqcDomains, qualityStatementIds: requirement.qualityStatements.map((item) => item.id),
        kloeIds: requirement.kloes.map((item) => item.id), regulationIds: requirement.regulations.map((item) => item.id),
      }))
      .catch((error) => setProblem(messageOf(error)));
  }, [requirementId]);

  if (problem) return <div className="card empty"><strong>{problem}</strong><p><Link href="/compliance/register/">Back to the register</Link></p></div>;
  if (!form) return <div className="skeleton" style={{ height: 240 }} />;
  if (!canEdit) return <div className="card empty"><strong>You do not have permission to edit requirements.</strong><p><Link href="/compliance/register/">Back to the register</Link></p></div>;

  /** Typing a configured regulation also links it, so the structured mapping and the text agree. */
  const changeRegulationText = (value: string) => {
    const regulation = matchRegulation(value);
    setForm((current) => (current ? { ...current, sourceReference: value, regulationIds: regulation && !current.regulationIds.includes(regulation.id) ? [...current.regulationIds, regulation.id] : current.regulationIds } : current));
  };
  const text = (key: keyof RequirementEditState) => (value: string) => setForm((current) => (current ? { ...current, [key]: value } : current));

  async function save() {
    if (!form) return;
    const found = validateFields({ title: form.title, categoryId: form.categoryId }, { title: [rules.required('A title'), rules.minLength(3, 'The title')], categoryId: [rules.required('A category')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      // Lists are sent even when empty, so clearing the CQC mapping saves.
      await services.compliance.updateRequirement(requirementId, { ...form });
      toast('Requirement updated.');
      router.push('/compliance/register/');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Edit requirement" subtitle="Change the details or the CQC mapping. Homes, owners and review history stay as they are." actions={<Link href="/compliance/register/" className="btn">Cancel</Link>} />
      <div className="card" style={{ maxWidth: 860 }}>
        <section className="form-section" aria-labelledby="section-details">
          <h3 id="section-details">Requirement details</h3>
          <TextField label="Requirement" value={form.title} onChange={text('title')} error={errors['title']} required />
          <div className="form-grid">
            <SelectField label="Category" value={form.categoryId} onChange={text('categoryId')} error={errors['categoryId']} required placeholder="Choose…" options={categories.map((category) => ({ value: category.id, label: category.name }))} />
            <SelectField label="Where it comes from" value={form.source} onChange={text('source')} options={SOURCE_OPTIONS} />
            <TextField label="Regulation or standard" value={form.sourceReference} onChange={changeRegulationText} suggestions={regulationSuggestions} placeholder="e.g. Regulation 12" hint="Start typing to pick a configured regulation, or enter your own." />
            <SelectField label="Risk level" value={form.riskLevel} onChange={text('riskLevel')} options={RISK_LEVEL_OPTIONS} />
          </div>
          <TextAreaField label="What must be met?" value={form.description} onChange={text('description')} />
        </section>
        <section className="form-section" aria-labelledby="section-review">
          <h3 id="section-review">Review</h3>
          <div className="form-grid">
            <SelectField label="How often is it reviewed?" value={form.frequency} onChange={text('frequency')} options={FREQUENCY_OPTIONS} />
          </div>
          <TextAreaField label="Evidence expected" value={form.evidenceRequired} onChange={text('evidenceRequired')} rows={3} />
          <TextAreaField label="Notes" value={form.notes} onChange={text('notes')} rows={2} />
        </section>
        <CqcMappingFields value={form as CqcMappingState} onChange={(mapping) => setForm((current) => (current ? { ...current, ...mapping } : current))} />
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
          <Link href="/compliance/register/" className="btn">Cancel</Link>
          <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
    </>
  );
}

export default function EditRequirementPage() {
  return <Suspense fallback={null}><EditRequirement /></Suspense>;
}
