'use client';

import { useEffect, useState } from 'react';
import type { ActionPersonView, CorrectiveActionDetail, RiskDetail, RiskScoringModelView } from '@growthplug-care/shared-types';
import { MultiSelectField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { ACTION_SOURCES_WITH_REFERENCE } from '../../constants/actions';
import { RAISE_SOURCE_OPTIONS } from '../../constants/cqc-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import type { ActionSeed } from '../../interfaces/action.interface';
import { services } from '../../lib/api';
import { FIX_FIELDS_MESSAGE, useFieldErrors } from '../../lib/useFieldErrors';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { RiskFormPanel } from '../risks/RiskFormPanel';
import { ActionReferenceField } from './ActionReferenceField';
import { AiDraftButton } from './AiDraftButton';

interface RaiseActionPanelProps {
  seed?: ActionSeed;
  onClose: () => void;
  onRaised: (action: CorrectiveActionDetail) => void;
}

/** Raises an action by hand, or from a finding or review that supplies the home, wording and priority. */
export function RaiseActionPanel({ seed, onClose, onRaised }: RaiseActionPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const [owners, setOwners] = useState<ActionPersonView[]>([]);
  const [managers, setManagers] = useState<ActionPersonView[]>([]);
  const [staff, setStaff] = useState<ActionPersonView[]>([]);
  const [trainingStaffIds, setTrainingStaffIds] = useState<string[]>([]);
  const [risk, setRisk] = useState<Pick<RiskDetail, 'id' | 'reference' | 'title'> | null>(null);
  const [riskModel, setRiskModel] = useState<RiskScoringModelView | null>(null);
  const [addingRisk, setAddingRisk] = useState(false);
  const [form, setForm] = useState({ careHomeId: seed?.careHomeId ?? '', title: seed?.title ?? '', description: '', priority: seed?.priority ?? 'MEDIUM', dueDate: '', ownerId: '', managerId: '', actionPlan: '', rootCause: '', sourceType: seed?.sourceType ?? 'MANUAL', sourceReference: '', verificationRequirements: '' });
  const [referencedId, setReferencedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fieldErrors = useFieldErrors();
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => { fieldErrors.clear(key); setForm((current) => ({ ...current, [key]: value })); };
  const fromSource = !!seed?.sourceId;

  // Only people who work in the chosen care home can own, manage or be trained for its actions.
  const homeId = form.careHomeId || seed?.careHomeId || '';
  useEffect(() => {
    setOwners([]); setManagers([]); setStaff([]); setTrainingStaffIds([]);
    setForm((current) => ({ ...current, ownerId: '', managerId: '' }));
    if (!homeId) return;
    services.actions.people(homeId, 'owner').then(setOwners).catch(() => undefined);
    services.actions.people(homeId, 'manager').then(setManagers).catch(() => undefined);
    services.actions.people(homeId, 'staff').then(setStaff).catch(() => undefined);
  }, [homeId]);

  async function startRisk() {
    try {
      if (!riskModel) setRiskModel(await services.risks.scoringModel());
      setAddingRisk(true);
    } catch (caught) {
      toast(messageOf(caught), 'error');
    }
  }

  async function save() {
    const valid = fieldErrors.check({
      careHomeId: !fromSource && !form.careHomeId && 'Choose the care home this is for.',
      title: form.title.trim().length < 3 && 'Give the action a short title.',
    });
    if (!valid) return setError(FIX_FIELDS_MESSAGE);
    setError('');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, sourceId: seed?.sourceId ?? referencedId ?? undefined, riskId: risk?.id, trainingStaffIds: trainingStaffIds.length ? trainingStaffIds : undefined };
      for (const key of Object.keys(payload)) if (payload[key] === '' || payload[key] === undefined) delete payload[key];
      if (fromSource) delete payload['careHomeId'];
      const created = await services.actions.create(payload);
      toast(`${created.reference} raised.`);
      onRaised(created);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Raise a corrective action" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Raise action'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {seed?.sourceLabel ? <div className="alert b"><span>Raised from <strong>{seed.sourceLabel}</strong>. The care home is taken from it.</span></div> : null}
      {!fromSource ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} placeholder="Choose…" options={homes.map((home) => ({ value: home.id, label: home.name }))} error={fieldErrors.errors['careHomeId']} required /> : null}
      {!fromSource ? <SelectField label="Where did this come from?" value={form.sourceType} onChange={(value) => { setReferencedId(null); setForm((current) => ({ ...current, sourceType: value as typeof current.sourceType, sourceReference: '' })); }} options={RAISE_SOURCE_OPTIONS} /> : null}
      {!fromSource && (ACTION_SOURCES_WITH_REFERENCE as readonly string[]).includes(form.sourceType) ? (
        <ActionReferenceField
          label="Report or notice reference"
          careHomeId={form.careHomeId}
          sourceType={form.sourceType as 'INSPECTION' | 'CQC_ASSESSMENT' | 'AUDIT_FINDING' | 'REGULATORY_BREACH'}
          reference={form.sourceReference}
          onChange={(reference, sourceId) => { setReferencedId(sourceId); set('sourceReference')(reference); }}
        />
      ) : null}
      <TextField label="What needs to be put right?" value={form.title} onChange={set('title')} error={fieldErrors.errors['title']} required />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} rows={3} />
      <AiDraftButton purpose="ACTION_DESCRIPTION" title={form.title} existing={form.description} onDraft={set('description')} />
      <div className="form-grid">
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={RISK_LEVEL_OPTIONS} />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} hint="Left empty, the due date follows the priority: critical 3 days, high 14, medium 28, low 3 months (set in Risk scoring settings)." />
      </div>
      {homeId ? (
        <div className="form-grid">
          <SelectField label="Owner" value={form.ownerId} onChange={set('ownerId')} placeholder="Assign later" options={owners.map((person) => ({ value: person.id, label: person.displayName }))} hint="People who work in this care home." />
          <SelectField label="Responsible manager" value={form.managerId} onChange={set('managerId')} placeholder="The home manager" options={managers.map((person) => ({ value: person.id, label: person.displayName }))} />
        </div>
      ) : null}
      <TextAreaField label="Root cause" value={form.rootCause} onChange={set('rootCause')} rows={2} hint="Why the gap happened, so it is fixed at the source." />
      <AiDraftButton purpose="ROOT_CAUSE" title={form.title} existing={form.rootCause} onDraft={set('rootCause')} />
      <TextAreaField label="Action plan" value={form.actionPlan} onChange={set('actionPlan')} rows={3} hint="The steps that will put this right." />
      <AiDraftButton purpose="ACTION_PLAN" title={form.title} existing={form.actionPlan} onDraft={set('actionPlan')} />
      <TextAreaField label="How will it be verified?" value={form.verificationRequirements} onChange={set('verificationRequirements')} rows={2} hint="For example: a photo of the repair and a signed checklist." />
      <AiDraftButton purpose="VERIFICATION" title={form.title} existing={form.verificationRequirements} onDraft={set('verificationRequirements')} />
      {homeId ? <MultiSelectField label="Staff training required" options={staff.map((person) => ({ value: person.id, label: person.displayName }))} value={trainingStaffIds} onChange={setTrainingStaffIds} placeholder="No training needed" /> : null}
      <p className="muted small-text" style={{ marginTop: '-.4rem' }}>Recorded as evidence for inspectors. It does not stop the action from being closed.</p>
      <div className="row between" style={{ gap: '.6rem', flexWrap: 'wrap' }}>
        {risk ? <span>Risk assessment: <strong>{risk.reference}</strong> · {risk.title}</span> : <span className="muted small-text">No risk assessment linked.</span>}
        <button type="button" className="btn small" disabled={!homeId} onClick={startRisk}>{risk ? 'Add another risk assessment' : '＋ Add risk assessment'}</button>
      </div>
      {addingRisk && riskModel ? <RiskFormPanel model={riskModel} seed={{ careHomeId: homeId, title: form.title, description: form.description }} onClose={() => setAddingRisk(false)} onSaved={(saved) => setRisk({ id: saved.id, reference: saved.reference, title: saved.title })} /> : null}
    </SideSlider>
  );
}
