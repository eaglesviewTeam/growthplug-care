'use client';

import { useEffect, useState } from 'react';
import type { IncidentCategoryView, IncidentDetail } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { INCIDENT_KIND_OPTIONS, SEVERITY_HINTS } from '../../constants/incidents';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import type { IncidentFormValues } from '../../interfaces/incident.interface';
import { services } from '../../lib/api';
import { messageOf, type FieldErrors } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { emptyIncidentForm, formFromIncident, payloadFromForm } from './incident-form.helper';
import { ExternalNotificationEditor, PeopleEditor, WitnessEditor } from './IncidentListEditors';

interface ReportIncidentPanelProps {
  /** When given, the panel edits this incident instead of reporting a new one. */
  existing?: IncidentDetail;
  onClose: () => void;
  onSaved: (id: string, reference: string) => void;
}

/** Reports an incident in plain words, or corrects a report that is still open. */
export function ReportIncidentPanel({ existing, onClose, onSaved }: ReportIncidentPanelProps) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHome = useCareHomeStore((state) => state.careHomeId);
  const [form, setForm] = useState<IncidentFormValues>(() => (existing ? formFromIncident(existing) : emptyIncidentForm(contextHome || (homes.length === 1 ? homes[0].id : ''))));
  const [categories, setCategories] = useState<IncidentCategoryView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof IncidentFormValues>(key: Key) => (value: IncidentFormValues[Key]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.incidents.categories().then(setCategories).catch((error) => toast(messageOf(error), 'error'));
  }, []);

  async function save() {
    const found: FieldErrors = {};
    if (!form.careHomeId) found['careHomeId'] = 'Choose the care home.';
    if (!form.categoryId) found['categoryId'] = 'Choose what kind of event this was.';
    if (form.title.trim().length < 3) found['title'] = 'Give it a short title.';
    if (!form.incidentAt || Number.isNaN(new Date(form.incidentAt).getTime())) found['incidentAt'] = 'Say when it happened.';
    else if (new Date(form.incidentAt).getTime() > Date.now() + 300_000) found['incidentAt'] = 'This cannot be in the future.';
    if (form.description.trim().length < 3) found['description'] = 'Describe what happened.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (existing) {
        await services.incidents.update(existing.id, payloadFromForm(form, false));
        toast('Report updated.');
        onSaved(existing.id, existing.reference);
      } else {
        const created = await services.incidents.report(payloadFromForm(form, true));
        toast(`Reported as ${created.reference}. Thank you.`);
        onSaved(created.id, created.reference);
      }
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const categoryOptions = categories.map((category) => ({ value: category.id, label: category.name }));
  // A category that has since been switched off still shows on the report it was chosen for.
  if (existing && !categoryOptions.some((option) => option.value === existing.categoryId)) categoryOptions.push({ value: existing.categoryId, label: existing.categoryName });

  return (
    <SideSlider
      title={existing ? `Edit ${existing.reference}` : 'Report an incident'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : existing ? 'Save changes' : 'Send report'}</button></>}
    >
      {!existing ? <p className="muted" style={{ marginTop: 0 }}>Tell us what happened. A manager will pick it up. You can add more detail later.</p> : null}
      {!existing ? <SelectField label="Care home" value={form.careHomeId} onChange={set('careHomeId')} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a care home" error={errors['careHomeId']} required /> : null}
      <div className="form-grid">
        <SelectField label="What kind of event?" value={form.kind} onChange={set('kind')} options={INCIDENT_KIND_OPTIONS} />
        <SelectField label="Category" value={form.categoryId} onChange={set('categoryId')} options={categoryOptions} placeholder="Choose a category" error={errors['categoryId']} required />
      </div>
      <TextField label="Short title" value={form.title} onChange={set('title')} placeholder="e.g. Resident slipped in the dining room" error={errors['title']} maxLength={160} required />
      <div className="field">
        <label htmlFor="incident-at">When did it happen? *</label>
        <input id="incident-at" type="datetime-local" value={form.incidentAt} max={new Date().toISOString().slice(0, 16)} onChange={(event) => set('incidentAt')(event.target.value)} aria-invalid={!!errors['incidentAt']} />
        {errors['incidentAt'] ? <span className="error" role="alert">{errors['incidentAt']}</span> : null}
      </div>
      <TextField label="Where in the home?" value={form.location} onChange={set('location')} placeholder="e.g. Lounge, Room 12, garden" maxLength={200} />
      <TextAreaField label="What happened?" value={form.description} onChange={set('description')} rows={4} error={errors['description']} required maxLength={6000} />
      <SelectField label="How serious was it?" value={form.severity} onChange={set('severity')} options={RISK_LEVEL_OPTIONS} hint={SEVERITY_HINTS[form.severity]} required />
      <TextAreaField label="What was done straight away?" value={form.immediateActions} onChange={set('immediateActions')} rows={2} maxLength={4000} />
      <TextAreaField label="Any injury or other effect?" value={form.injuryDetails} onChange={set('injuryDetails')} rows={2} maxLength={4000} />
      <TextAreaField label="What could have happened?" value={form.potentialConsequences} onChange={set('potentialConsequences')} rows={2} maxLength={4000} />
      <PeopleEditor entries={form.peopleInvolved} onChange={set('peopleInvolved')} />
      <WitnessEditor entries={form.witnesses} onChange={set('witnesses')} />
      {existing ? <ExternalNotificationEditor entries={form.externalNotifications} onChange={set('externalNotifications')} /> : null}
    </SideSlider>
  );
}
