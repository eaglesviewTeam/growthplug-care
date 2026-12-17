'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { AssessableItem, AssessmentFrameworkView, CqcAssessmentSummary, CorrectiveActionSummary, InspectionOutcomeView } from '@growthplug-care/shared-types';
import { MultiSelectField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { CQC_DOMAIN_OPTIONS } from '../../constants/cqc';
import { ASSESSMENT_TYPE_HINTS, ASSESSMENT_TYPE_OPTIONS, INSPECTION_CATEGORY_OPTIONS, RECURRENCE_OPTIONS } from '../../constants/cqc-ui';
import { services } from '../../lib/api';
import { useUserChoices } from '../../lib/useUserChoices';
import { FIX_FIELDS_MESSAGE, useFieldErrors } from '../../lib/useFieldErrors';
import { messageOf } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';
import { useCareHomeStore } from '../../store/care-home.store';
import { AssessAgainstPicker } from './AssessAgainstPicker';

interface InspectionSetupPanelProps {
  /** External inspections are set up from the External tab, mock ones from the Mock tab. */
  external?: boolean;
  onClose: () => void;
  onStarted: (id: string) => void;
}

/**
 * Sets up an inspection. Choosing frameworks fills "Assess against" with their items, all ticked. A trial needs only a
 * lead; any other inspection needs a lead, a reviewer and an approver. A periodic inspection can repeat like a calendar
 * event, and a follow-up names the action it checks.
 */
export function InspectionSetupPanel({ external, onClose, onStarted }: InspectionSetupPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const me = useAuthStore((state) => state.profile);
  const people = useUserChoices();
  const [frameworks, setFrameworks] = useState<AssessmentFrameworkView[]>([]);
  const [items, setItems] = useState<AssessableItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [actions, setActions] = useState<CorrectiveActionSummary[]>([]);
  const [previous, setPrevious] = useState<CqcAssessmentSummary[]>([]);
  const [outcomes, setOutcomes] = useState<InspectionOutcomeView[]>([]);
  const [form, setForm] = useState({
    name: '', careHomeId: contextHome || (homes.length === 1 ? homes[0].id : ''), type: 'PERIODIC', category: external ? 'EXTERNAL' : 'INTERNAL', periodStart: '', periodEnd: '',
    leadId: me?.id ?? '', reviewerId: '', approverId: '', relatedActionId: '', connectedAssessmentId: '', connectedOutcomeId: '', externalBody: '', repeat: '', interval: '1', occurrences: '4',
  });
  const [frameworkIds, setFrameworkIds] = useState<string[]>([]);
  const [itemIds, setItemIds] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const fieldErrors = useFieldErrors();
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => { fieldErrors.clear(key); setForm((current) => ({ ...current, [key]: value })); };
  const trial = form.type === 'ONE_OFF_TRIAL';

  useEffect(() => {
    services.cqc.frameworks().then((rows) => setFrameworks(rows.filter((row) => row.isActive))).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!frameworkIds.length) { setItems([]); setItemIds([]); return; }
    setLoadingItems(true);
    services.cqc.assessableItems(frameworkIds)
      .then((rows) => { setItems(rows); setItemIds(rows.map((row) => row.id)); })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setLoadingItems(false));
  }, [frameworkIds]);

  useEffect(() => {
    if (!form.careHomeId) return;
    if (form.type === 'FOLLOW_UP') services.actions.list({ ...OPTIONS_QUERY, careHomeId: form.careHomeId }).then((result) => setActions(result.data)).catch(() => setActions([]));
    services.cqc.assessments({ ...OPTIONS_QUERY, careHomeId: form.careHomeId }).then((result) => setPrevious(result.data)).catch(() => setPrevious([]));
    services.cqc.outcomes({ ...OPTIONS_QUERY, careHomeId: form.careHomeId }).then((result) => setOutcomes(result.data)).catch(() => setOutcomes([]));
  }, [form.careHomeId, form.type]);

  async function start() {
    const valid = fieldErrors.check({
      name: form.name.trim().length < 3 && 'Give the inspection a name.',
      careHomeId: !form.careHomeId && 'Choose the care home.',
      externalBody: form.category === 'EXTERNAL' && !form.externalBody.trim() && 'Name who is carrying out the external inspection.',
      periodStart: !form.periodStart && 'Give the start date.',
      periodEnd: !form.periodEnd ? 'Give the end date.' : form.periodEnd < form.periodStart && 'The end date is before the start.',
      relatedActionId: form.type === 'FOLLOW_UP' && !form.relatedActionId && 'Choose the action this follows up.',
      frameworkIds: !frameworkIds.length && 'Choose at least one framework.',
      itemIds: !!frameworkIds.length && !itemIds.length && 'Choose at least one item to assess against.',
      leadId: !form.leadId && 'Choose the lead.',
      reviewerId: !trial && !form.reviewerId && 'Choose a reviewer.',
      approverId: !trial && !form.approverId && 'Choose an approver.',
    });
    if (!valid) return setError(FIX_FIELDS_MESSAGE);
    setError('');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name, careHomeId: form.careHomeId, type: form.type, category: form.category, frameworkIds, periodStart: form.periodStart, periodEnd: form.periodEnd, leadId: form.leadId,
        ...(itemIds.length === items.length ? {} : { itemIds }), ...(domains.length ? { domains } : {}), ...(memberIds.length ? { memberIds } : {}),
        ...(trial ? {} : { reviewerId: form.reviewerId, approverId: form.approverId }),
        ...(form.type === 'FOLLOW_UP' ? { relatedActionId: form.relatedActionId } : {}),
        ...(form.connectedAssessmentId ? { connectedAssessmentId: form.connectedAssessmentId } : {}),
        ...(form.connectedOutcomeId ? { connectedOutcomeId: form.connectedOutcomeId } : {}),
        ...(form.category === 'EXTERNAL' ? { externalBody: form.externalBody.trim() } : {}),
        ...(form.type === 'PERIODIC' && form.repeat ? { recurrence: { frequency: form.repeat, interval: Number(form.interval) || 1, occurrences: Number(form.occurrences) || 2 } } : {}),
      };
      const created = await services.cqc.startAssessment(payload);
      toast(form.repeat && form.type === 'PERIODIC' ? `Inspection started, and ${Number(form.occurrences) - 1} later ones scheduled.` : 'Inspection started.');
      onStarted(created.id);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  const categories = INSPECTION_CATEGORY_OPTIONS.filter((option) => (external ? option.value === 'EXTERNAL' : option.value !== 'EXTERNAL'));
  return (
    <SideSlider title={external ? 'Set up an external inspection' : 'Start a mock inspection'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Start'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <section className="form-section">
        <h3>What it is</h3>
        <TextField label="Name" value={form.name} onChange={set('name')} placeholder="e.g. Safe and Well-led review" error={fieldErrors.errors['name']} required />
        <div className="form-grid">
          <SelectField label="Care home" value={form.careHomeId} onChange={(value) => { fieldErrors.clear('careHomeId'); setForm((current) => ({ ...current, careHomeId: value, relatedActionId: '', connectedAssessmentId: '', connectedOutcomeId: '' })); }} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose…" error={fieldErrors.errors['careHomeId']} required />
          <SelectField label="Scope" value={form.category} onChange={set('category')} options={categories} />
          <SelectField label="Type" value={form.type} onChange={set('type')} options={ASSESSMENT_TYPE_OPTIONS} hint={ASSESSMENT_TYPE_HINTS[form.type]} />
          {form.category === 'EXTERNAL' ? <TextField label="Carried out by" value={form.externalBody} onChange={set('externalBody')} placeholder="e.g. CQC, local authority" error={fieldErrors.errors['externalBody']} required /> : null}
          <TextField label="Starts" type="date" value={form.periodStart} onChange={set('periodStart')} error={fieldErrors.errors['periodStart']} required />
          <TextField label="Ends" type="date" value={form.periodEnd} onChange={set('periodEnd')} error={fieldErrors.errors['periodEnd']} required />
        </div>
        {form.type === 'FOLLOW_UP' ? <SelectField label="Action it follows up" value={form.relatedActionId} onChange={set('relatedActionId')} options={actions.map((action) => ({ value: action.id, label: `${action.reference} ${action.title}` }))} placeholder="Choose…" error={fieldErrors.errors['relatedActionId']} required /> : null}
        {form.type === 'PERIODIC' ? (
          <div className="form-grid">
            <SelectField label="Repeats" value={form.repeat} onChange={set('repeat')} options={RECURRENCE_OPTIONS} placeholder="Does not repeat" />
            {form.repeat ? <TextField label="Every how many?" type="number" value={form.interval} onChange={set('interval')} hint="2 with Every month means every other month." /> : null}
            {form.repeat ? <TextField label="How many in all?" type="number" value={form.occurrences} onChange={set('occurrences')} hint="Including this one; up to 24." /> : null}
          </div>
        ) : null}
        <SelectField label="Connected inspection" value={form.connectedAssessmentId} onChange={set('connectedAssessmentId')} options={previous.map((row) => ({ value: row.id, label: `${row.reference} ${row.name}` }))} placeholder="None" hint="An earlier mock inspection this one builds on." />
        <SelectField label="Connected external inspection" value={form.connectedOutcomeId} onChange={set('connectedOutcomeId')} options={outcomes.map((row) => ({ value: row.id, label: `${row.reference} · ${row.inspectorBody}, ${row.inspectedAt.slice(0, 10)}` }))} placeholder="None" hint="An official inspection report this one prepares for or responds to." />
      </section>
      <section className="form-section">
        <h3>Assess against</h3>
        <MultiSelectField label="Frameworks" options={frameworks.map((entry) => ({ value: entry.id, label: entry.name }))} value={frameworkIds} onChange={(ids) => { fieldErrors.clear('frameworkIds'); setFrameworkIds(ids); }} placeholder="Choose…" error={fieldErrors.errors['frameworkIds']} />
        <AssessAgainstPicker items={items} selected={itemIds} onChange={(ids) => { fieldErrors.clear('itemIds'); setItemIds(ids); }} loading={loadingItems} error={fieldErrors.errors['itemIds']} />
        <MultiSelectField label="Key questions" options={CQC_DOMAIN_OPTIONS} value={domains} onChange={setDomains} placeholder="All five" hint="Leave empty to cover all five." />
      </section>
      <section className="form-section">
        <h3>Team</h3>
        <div className="form-grid">
          <SelectField label="Lead" value={form.leadId} onChange={set('leadId')} options={people} placeholder="Choose…" error={fieldErrors.errors['leadId']} required />
          {trial ? null : <SelectField label="Reviewer" value={form.reviewerId} onChange={set('reviewerId')} options={people.filter((person) => person.value !== form.leadId)} placeholder="Choose…" error={fieldErrors.errors['reviewerId']} required />}
          {trial ? null : <SelectField label="Approver" value={form.approverId} onChange={set('approverId')} options={people.filter((person) => person.value !== form.leadId)} placeholder="Choose…" error={fieldErrors.errors['approverId']} required />}
        </div>
        <MultiSelectField label="Members" options={people.filter((person) => person.value !== form.leadId)} value={memberIds} onChange={setMemberIds} placeholder="None" hint="They can answer questions too." />
      </section>
    </SideSlider>
  );
}
