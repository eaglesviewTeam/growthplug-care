'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { RiskCategoryView, RiskDetail, RiskScoringModelView, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import type { RiskFormState } from '../../interfaces/risk.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { AttachmentsPanel } from '../attachments/AttachmentsPanel';
import { FIX_FIELDS_MESSAGE, useFieldErrors } from '../../lib/useFieldErrors';
import { messageOf } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';
import { useCareHomeStore } from '../../store/care-home.store';
import { RiskCategoriesDialog } from './RiskCategoriesDialog';
import { RiskScorePreview } from './RiskScorePreview';

interface RiskFormPanelProps {
  /** Present when editing; the form then starts from this risk. */
  risk?: RiskDetail;
  model: RiskScoringModelView;
  onClose: () => void;
  onSaved: (risk: RiskDetail) => void;
  /** Starting wording and home when the risk is created from somewhere else, such as an action. */
  seed?: { careHomeId?: string; title?: string; description?: string };
}

const levelOptions = (labels: string[]) => labels.map((label, index) => ({ value: String(index + 1), label: `${index + 1} – ${label}` }));

/** Records or edits a risk. The ratings are described in words and the scores update as they are chosen. */
export function RiskFormPanel({ risk, model, onClose, onSaved, seed }: RiskFormPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const currentHomeId = useCareHomeStore((state) => state.careHomeId);
  const myId = useAuthStore((state) => state.profile?.id ?? '');
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState<RiskFormState>({
    careHomeId: risk?.careHomeId ?? seed?.careHomeId ?? currentHomeId ?? '',
    title: risk?.title ?? seed?.title ?? '',
    category: risk?.category ?? '',
    description: risk?.description ?? seed?.description ?? '',
    ownerId: risk?.ownerId ?? myId,
    likelihood: risk?.likelihood ?? 1,
    impact: risk?.impact ?? 1,
    residualLikelihood: risk?.residualLikelihood ?? risk?.likelihood ?? 1,
    residualImpact: risk?.residualImpact ?? risk?.impact ?? 1,
    existingControls: risk?.existingControls ?? '',
    controlEffectiveness: risk?.controlEffectiveness ?? 'NONE',
    mitigationPlan: risk?.mitigationPlan ?? '',
    actionOwnerId: risk?.actionOwnerId ?? '',
    reviewDate: risk?.reviewDate.slice(0, 10) ?? '',
  });
  const [error, setError] = useState('');
  const fieldErrors = useFieldErrors();
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<RiskCategoryView[]>([]);
  const [managingCategories, setManagingCategories] = useState(false);
  const set = <K extends keyof RiskFormState>(key: K) => (value: RiskFormState[K]) => { fieldErrors.clear(key); setForm((current) => ({ ...current, [key]: value })); };
  const text = (key: keyof RiskFormState) => (value: string) => set(key)(value as never);

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  useEffect(() => {
    services.risks.categories(form.careHomeId || undefined).then((rows) => setCategories(form.careHomeId ? rows : rows.filter((row) => !row.careHomeId))).catch(() => setCategories([]));
  }, [form.careHomeId, managingCategories]);

  async function save() {
    const valid = fieldErrors.check({
      careHomeId: !risk && !form.careHomeId && 'Choose the care home this risk is in.',
      title: form.title.trim().length < 3 && 'Give the risk a short title.',
      category: !form.category && 'Choose a category.',
      description: form.description.trim().length < 3 && 'Describe the risk.',
      ownerId: !form.ownerId && 'Choose who owns this risk.',
    });
    if (!valid) return setError(FIX_FIELDS_MESSAGE);
    setError('');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        category: form.category,
        description: form.description,
        ownerId: form.ownerId,
        likelihood: form.likelihood,
        impact: form.impact,
        residualLikelihood: form.residualLikelihood,
        residualImpact: form.residualImpact,
        existingControls: form.existingControls,
        controlEffectiveness: form.controlEffectiveness,
        mitigationPlan: form.mitigationPlan,
      };
      if (form.actionOwnerId) payload['actionOwnerId'] = form.actionOwnerId;
      if (form.reviewDate) payload['reviewDate'] = form.reviewDate;
      const saved = risk ? await services.risks.update(risk.id, payload) : await services.risks.create({ ...payload, careHomeId: form.careHomeId });
      toast(risk ? 'Risk updated.' : 'Risk recorded.');
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  const personOptions = people.map((person) => ({ value: person.id, label: person.displayName }));
  return (
    <SideSlider title={risk ? `Edit ${risk.reference}` : 'Record a risk'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {!risk ? <SelectField label="Which care home?" value={form.careHomeId} onChange={text('careHomeId')} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} error={fieldErrors.errors['careHomeId']} required /> : null}
      <TextField label="Risk title" value={form.title} onChange={text('title')} maxLength={160} error={fieldErrors.errors['title']} required />
      <SelectField label="Category" value={form.category} onChange={text('category')} placeholder="Choose…" options={[...new Set([...(form.category ? [form.category] : []), ...categories.map((entry) => entry.name)])].map((name) => ({ value: name, label: name }))} hint={form.careHomeId ? undefined : 'Choose the care home to see any categories added for it.'} error={fieldErrors.errors['category']} required />
      {form.careHomeId ? <p style={{ margin: '-.4rem 0 .6rem' }}><button type="button" className="btn small ghost" onClick={() => setManagingCategories(true)}>Add or remove categories</button></p> : null}
      <TextAreaField label="What could go wrong, and why?" value={form.description} onChange={text('description')} rows={3} error={fieldErrors.errors['description']} required />
      <div className="form-grid">
        <SelectField label="How likely is it?" value={String(form.likelihood)} onChange={(value) => set('likelihood')(Number(value))} options={levelOptions(model.likelihoodLabels)} />
        <SelectField label="How bad would it be?" value={String(form.impact)} onChange={(value) => set('impact')(Number(value))} options={levelOptions(model.impactLabels)} />
      </div>
      <TextAreaField label="Controls already in place" value={form.existingControls} onChange={text('existingControls')} rows={2} />
      <div className="form-grid">
        <SelectField label="How likely is it after controls?" value={String(form.residualLikelihood)} onChange={(value) => set('residualLikelihood')(Number(value))} options={levelOptions(model.likelihoodLabels)} />
        <SelectField label="How bad would it be after controls?" value={String(form.residualImpact)} onChange={(value) => set('residualImpact')(Number(value))} options={levelOptions(model.impactLabels)} />
      </div>
      <RiskScorePreview model={model} likelihood={form.likelihood} impact={form.impact} controlEffectiveness={form.controlEffectiveness} residualLikelihood={form.residualLikelihood} residualImpact={form.residualImpact} />
      <TextAreaField label="Plan to reduce the risk" value={form.mitigationPlan} onChange={text('mitigationPlan')} rows={3} />
      {personOptions.length ? (
        <>
          <SelectField label="Risk owner" value={form.ownerId} onChange={text('ownerId')} placeholder="Choose…" options={personOptions} hint="Must be someone who can manage risks in this home." error={fieldErrors.errors['ownerId']} required />
          <SelectField label="Who carries out the plan?" value={form.actionOwnerId} onChange={text('actionOwnerId')} placeholder="Not decided yet" options={personOptions} />
        </>
      ) : <p className="muted small-text">You will be the owner of this risk. You need permission to see people before you can pick someone else.</p>}
      <TextField label="Next review" type="date" value={form.reviewDate} onChange={text('reviewDate')} hint="Leave empty and the review date follows from how serious the risk is." />
      {risk ? <AttachmentsPanel entityType="Risk" entityId={risk.id} careHomeId={risk.careHomeId} canEdit /> : null}
      {managingCategories ? <RiskCategoriesDialog careHomeId={form.careHomeId} onClose={() => setManagingCategories(false)} /> : null}
    </SideSlider>
  );
}
