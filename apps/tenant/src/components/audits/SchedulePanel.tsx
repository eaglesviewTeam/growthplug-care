'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { AuditTemplateSummary, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { AUDIT_FREQUENCY_OPTIONS } from '../../constants/audits';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

const today = () => new Date().toISOString().slice(0, 10);

/** Schedules an audit for one or several homes: a group-level programme is a single request. */
export function SchedulePanel({ onClose, onScheduled }: { onClose: () => void; onScheduled: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const [templates, setTemplates] = useState<AuditTemplateSummary[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState({ templateId: '', title: '', auditorId: '', scheduledDate: today(), dueDate: today(), frequency: 'AD_HOC', priority: 'MEDIUM', scope: '', instructions: '' });
  const [homeIds, setHomeIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.audits.templates({ ...OPTIONS_QUERY, status: 'PUBLISHED' }).then((result) => setTemplates(result.data)).catch(() => undefined);
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    if (!form.templateId) return setError('Choose a template.');
    if (!homeIds.length) return setError('Choose at least one care home.');
    if (!form.auditorId) return setError('Choose who will carry out the audit.');
    if (form.dueDate < form.scheduledDate) return setError('The due date cannot be before the start date.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, careHomeIds: homeIds };
      for (const key of Object.keys(form)) if (payload[key] === '') delete payload[key];
      const created = await services.audits.schedule(payload);
      toast(`${created.length} audit${created.length === 1 ? '' : 's'} scheduled.`);
      onScheduled();
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Schedule an audit" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Scheduling…' : 'Schedule'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <SelectField label="Which template?" value={form.templateId} onChange={set('templateId')} placeholder="Choose…" options={templates.map((template) => ({ value: template.id, label: `${template.name} (v${template.version})` }))} required />
      <TextField label="Title" value={form.title} onChange={set('title')} hint="Leave empty to use the template name." />
      <div className="field">
        <span className="label">Which care homes? *</span>
        <div className="checks">
          {homes.map((home) => <CheckboxField key={home.id} label={home.name} checked={homeIds.includes(home.id)} onChange={(checked) => setHomeIds(checked ? [...homeIds, home.id] : homeIds.filter((id) => id !== home.id))} />)}
        </div>
        <span className="hint">Choosing several creates one audit for each home.</span>
      </div>
      {people.length ? <SelectField label="Who carries it out?" value={form.auditorId} onChange={set('auditorId')} placeholder="Choose…" options={people.map((person) => ({ value: person.id, label: person.displayName }))} required /> : <p className="muted small-text">You need permission to see people before you can pick an auditor.</p>}
      <div className="form-grid">
        <TextField label="Starts" type="date" value={form.scheduledDate} onChange={set('scheduledDate')} />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} />
        <SelectField label="Repeats" value={form.frequency} onChange={set('frequency')} options={AUDIT_FREQUENCY_OPTIONS} hint="The next one is scheduled once this is approved." />
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={RISK_LEVEL_OPTIONS} />
      </div>
      <TextAreaField label="Scope" value={form.scope} onChange={set('scope')} rows={2} />
      <TextAreaField label="Instructions for the auditor" value={form.instructions} onChange={set('instructions')} rows={3} />
    </SideSlider>
  );
}
