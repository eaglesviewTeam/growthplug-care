'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ComplianceCategoryView, RegionView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, PageHeader, SelectField, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { CqcMappingFields } from '../../../../components/compliance/CqcMappingFields';
import { APPLICABILITY_OPTIONS, FREQUENCY_OPTIONS, SOURCE_OPTIONS } from '../../../../constants/compliance';
import { RISK_LEVEL_OPTIONS } from '../../../../constants/list-filters';
import type { RequirementFormState } from '../../../../interfaces/compliance.interface';
import { services } from '../../../../lib/api';
import { useRegulations } from '../../../../lib/useRegulations';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

const today = () => new Date().toISOString().slice(0, 10);

export default function NewRequirementPage() {
  const router = useRouter();
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const canViewRegions = usePermission('region:view');
  const [categories, setCategories] = useState<ComplianceCategoryView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [regions, setRegions] = useState<RegionView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<RequirementFormState>({
    title: '', categoryId: '', requirementReference: '', description: '', source: 'CQC', sourceReference: '', frequency: 'MONTHLY', riskLevel: 'MEDIUM', cqcDomains: [], qualityStatementIds: [], kloeIds: [], regulationIds: [],
    effectiveDate: today(), ownerId: '', evidenceRequired: '', notes: '', applicability: 'CARE_HOME', regionIds: [], careHomeIds: [],
  });
  const { suggestions: regulationSuggestions, match: matchRegulation } = useRegulations();
  const text = (key: keyof RequirementFormState) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  /** Typing a configured regulation also links it, so the structured mapping and the text agree. */
  const changeRegulationText = (value: string) => {
    const regulation = matchRegulation(value);
    setForm((current) => ({ ...current, sourceReference: value, regulationIds: regulation && !current.regulationIds.includes(regulation.id) ? [...current.regulationIds, regulation.id] : current.regulationIds }));
  };

  useEffect(() => {
    services.compliance.categories().then((rows) => setCategories(rows.filter((row) => row.isActive))).catch(() => undefined);
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
    if (canViewRegions) services.regions.list(OPTIONS_QUERY).then((result) => setRegions(result.data)).catch(() => undefined);
  }, [canViewUsers, canViewRegions]);

  const toggle = (key: 'regionIds' | 'careHomeIds', id: string) =>
    setForm((current) => ({ ...current, [key]: current[key].includes(id) ? current[key].filter((entry) => entry !== id) : [...current[key], id] }));

  async function save() {
    const found = validateFields(
      { title: form.title, categoryId: form.categoryId, effectiveDate: form.effectiveDate },
      { title: [rules.required('A title'), rules.minLength(3, 'The title')], categoryId: [rules.required('A category')], effectiveDate: [rules.required('A start date')] },
    );
    if (form.applicability === 'CARE_HOME' && !form.careHomeIds.length) found['applicability'] = 'Choose at least one care home.';
    if (form.applicability === 'REGION' && !form.regionIds.length) found['applicability'] = 'Choose at least one region.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== '' && !(Array.isArray(value) && value.length === 0)));
      await services.compliance.createRequirement(payload);
      toast('Requirement added. Review tasks have been created for the owners.');
      router.push('/compliance/register/');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Add a compliance requirement" subtitle="Say what must be met, who is responsible and how often it is checked. Review tasks are created for you." actions={<Link href="/compliance/register/" className="btn">Cancel</Link>} />
      <div className="card" style={{ maxWidth: 860 }}>
        <section className="form-section" aria-labelledby="section-details">
          <h3 id="section-details">Requirement details</h3>
          <TextField label="Requirement" value={form.title} onChange={text('title')} error={errors['title']} required placeholder="e.g. Fire safety arrangements" />
          <div className="form-grid">
            <SelectField label="Category" value={form.categoryId} onChange={text('categoryId')} error={errors['categoryId']} required placeholder="Choose…" options={categories.map((category) => ({ value: category.id, label: category.name }))} />
            <TextField label="Your own reference" value={form.requirementReference} onChange={text('requirementReference')} hint="Optional" />
            <SelectField label="Where it comes from" value={form.source} onChange={text('source')} options={SOURCE_OPTIONS} />
            <TextField label="Regulation or standard" value={form.sourceReference} onChange={changeRegulationText} suggestions={regulationSuggestions} placeholder="e.g. Regulation 12" hint="Start typing to pick a configured regulation, or enter your own." />
            <SelectField label="Risk level" value={form.riskLevel} onChange={text('riskLevel')} options={RISK_LEVEL_OPTIONS} />
          </div>
          <TextAreaField label="What must be met?" value={form.description} onChange={text('description')} />
        </section>

        <section className="form-section" aria-labelledby="section-review">
          <h3 id="section-review">Review and ownership</h3>
          <div className="form-grid">
            <SelectField label="How often is it reviewed?" value={form.frequency} onChange={text('frequency')} options={FREQUENCY_OPTIONS} />
            <TextField label="Applies from" type="date" value={form.effectiveDate} onChange={text('effectiveDate')} error={errors['effectiveDate']} required />
            {people.length ? <SelectField label="Responsible person" value={form.ownerId} onChange={text('ownerId')} placeholder="Choose later" hint="Each home can have its own owner afterwards." options={people.map((person) => ({ value: person.id, label: person.displayName }))} /> : null}
          </div>
          <TextAreaField label="Evidence expected" value={form.evidenceRequired} onChange={text('evidenceRequired')} hint="If you fill this in, a review cannot be marked compliant without evidence attached." rows={3} />
          <TextAreaField label="Notes" value={form.notes} onChange={text('notes')} rows={2} />
        </section>

        <CqcMappingFields value={form} onChange={(mapping) => setForm((current) => ({ ...current, ...mapping }))} />

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ fontWeight: 600, marginBottom: '.4rem' }}>Which homes does it apply to?</legend>
          <SelectField label="Applies to" value={form.applicability} onChange={text('applicability')} options={APPLICABILITY_OPTIONS} />
          {form.applicability === 'CARE_HOME' ? <div className="checks">{homes.map((home) => <CheckboxField key={home.id} label={home.name} checked={form.careHomeIds.includes(home.id)} onChange={() => toggle('careHomeIds', home.id)} />)}</div> : null}
          {form.applicability === 'REGION' ? <div className="checks">{regions.map((region) => <CheckboxField key={region.id} label={`${region.name} (${region.careHomeCount ?? 0} homes)`} checked={form.regionIds.includes(region.id)} onChange={() => toggle('regionIds', region.id)} />)}</div> : null}
          {errors['applicability'] ? <div className="field"><span className="error" role="alert">{errors['applicability']}</span></div> : null}
        </fieldset>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
          <Link href="/compliance/register/" className="btn">Cancel</Link>
          <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Add requirement'}</button>
        </div>
      </div>
    </>
  );
}
