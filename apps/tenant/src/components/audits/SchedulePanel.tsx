'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { AuditRoleHolders, AuditTemplateSummary, AuditType, RoleView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { AUDIT_FREQUENCY_OPTIONS, AUDIT_TYPE_OPTIONS } from '../../constants/audits';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';
import { AiDraftButton } from '../actions/AiDraftButton';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Schedules an audit for one or several homes: a group-level programme is a single request. The auditor is either one
 * person, or a role, in which case each home's audit goes to the person holding that role there (such as its regional manager).
 */
export function SchedulePanel({ auditType, onClose, onScheduled }: { auditType?: AuditType; onClose: () => void; onScheduled: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const canViewUsers = usePermission('user:view');
  const [templates, setTemplates] = useState<AuditTemplateSummary[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [byRole, setByRole] = useState(false);
  const [holders, setHolders] = useState<AuditRoleHolders[]>([]);
  const [form, setForm] = useState({ auditType: (auditType ?? 'INTERNAL') as AuditType, externalBody: '', externalContact: '', templateId: '', title: '', auditorId: '', auditorRoleId: '', scheduledDate: today(), dueDate: today(), frequency: 'AD_HOC', priority: 'MEDIUM', scope: '', instructions: '' });
  const [homeIds, setHomeIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    services.audits.templates({ ...OPTIONS_QUERY, status: 'PUBLISHED', auditType: form.auditType }).then((result) => setTemplates(result.data)).catch(() => undefined);
  }, [form.auditType]);

  useEffect(() => {
    if (!canViewUsers) return;
    services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
    services.roles.list().then(setRoles).catch(() => undefined);
  }, [canViewUsers]);

  // Shows who the role picks in each home, so nobody is surprised by who gets the audit.
  useEffect(() => {
    if (!byRole || !form.auditorRoleId || !homeIds.length) return setHolders([]);
    services.audits.roleHolders(form.auditorRoleId, homeIds).then(setHolders).catch((caught) => setError(messageOf(caught)));
  }, [byRole, form.auditorRoleId, homeIds]);

  async function save() {
    if (!form.templateId) return setError('Choose a template.');
    if (!homeIds.length) return setError('Choose at least one care home.');
    if (form.auditType === 'EXTERNAL' && !form.externalBody.trim()) return setError('Name the organisation carrying out the external audit.');
    if (byRole ? !form.auditorRoleId : !form.auditorId) return setError(byRole ? 'Choose the role that carries out the audit.' : 'Choose who will carry out the audit.');
    const uncovered = byRole ? holders.find((entry) => !entry.people.length) : undefined;
    if (uncovered) return setError(`No one with that role can carry out audits at ${uncovered.careHomeName}.`);
    if (form.dueDate < form.scheduledDate) return setError('The due date cannot be before the start date.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { ...form, careHomeIds: homeIds, ...(byRole ? { auditorId: '' } : { auditorRoleId: '' }), ...(form.auditType === 'EXTERNAL' ? {} : { externalBody: '', externalContact: '' }) };
      for (const key of Object.keys(payload)) if (payload[key] === '') delete payload[key];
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
    <SideSlider title={form.auditType === 'EXTERNAL' ? 'Schedule an external audit' : 'Schedule an audit'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Scheduling…' : 'Schedule'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      {auditType ? null : <SelectField label="Type of audit" value={form.auditType} onChange={(value) => setForm((current) => ({ ...current, auditType: value as AuditType, templateId: '' }))} options={AUDIT_TYPE_OPTIONS} />}
      {form.auditType === 'EXTERNAL' ? (
        <div className="form-grid">
          <TextField label="Carried out by" value={form.externalBody} onChange={set('externalBody')} placeholder="e.g. Boots pharmacy, local fire service" required />
          <TextField label="Their contact" value={form.externalContact} onChange={set('externalContact')} hint="Name, email or phone." />
        </div>
      ) : null}
      <SelectField label="Which template?" value={form.templateId} onChange={set('templateId')} placeholder="Choose…" options={templates.map((template) => ({ value: template.id, label: `${template.name} (v${template.version})` }))} required />
      <TextField label="Title" value={form.title} onChange={set('title')} hint="Leave empty to use the template name." />
      <div className="field">
        <span className="label">Which care homes? *</span>
        <div className="checks">
          {homes.map((home) => <CheckboxField key={home.id} label={home.name} checked={homeIds.includes(home.id)} onChange={(checked) => setHomeIds(checked ? [...homeIds, home.id] : homeIds.filter((id) => id !== home.id))} />)}
        </div>
        <span className="hint">Choosing several creates one audit for each home.</span>
      </div>
      {people.length ? (
        <>
          <div className="field">
            <span className="label">{form.auditType === 'EXTERNAL' ? 'Who looks after it here?' : 'Who carries it out?'}</span>
            <div className="seg" role="group" aria-label="Pick the auditor by">
              <button type="button" className={byRole ? undefined : 'on'} aria-pressed={!byRole} onClick={() => setByRole(false)}>A person</button>
              <button type="button" className={byRole ? 'on' : undefined} aria-pressed={byRole} onClick={() => setByRole(true)}>A role</button>
            </div>
          </div>
          {byRole ? (
            <>
              <SelectField label="Role" value={form.auditorRoleId} onChange={set('auditorRoleId')} placeholder="Choose…" options={roles.map((role) => ({ value: role.id, label: role.name }))} hint="Each home's audit goes to the person holding this role there." required />
              {holders.length ? (
                <ul className="plain-list small-text">
                  {holders.map((entry) => <li key={entry.careHomeId}><strong>{entry.careHomeName}:</strong> {entry.people.length ? entry.people.map((person, index) => (index === 0 ? person.name : <span key={person.id} className="muted">, {person.name}</span>)) : <span className="tone-r">no one with this role can audit here</span>}</li>)}
                </ul>
              ) : null}
            </>
          ) : (
            <SelectField label="Person" value={form.auditorId} onChange={set('auditorId')} placeholder="Choose…" options={people.map((person) => ({ value: person.id, label: person.displayName }))} required />
          )}
        </>
      ) : <p className="muted small-text">You need permission to see people before you can pick an auditor.</p>}
      <div className="form-grid">
        <TextField label="Starts" type="date" value={form.scheduledDate} onChange={set('scheduledDate')} />
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} />
        <SelectField label="Repeats" value={form.frequency} onChange={set('frequency')} options={AUDIT_FREQUENCY_OPTIONS} hint="The next one is scheduled once this is approved." />
        <SelectField label="Priority" value={form.priority} onChange={set('priority')} options={RISK_LEVEL_OPTIONS} />
      </div>
      <TextAreaField label="Scope" value={form.scope} onChange={set('scope')} rows={2} />
      <AiDraftButton purpose="AUDIT_SCOPE" title={form.title} existing={form.scope} onDraft={set('scope')} />
      <TextAreaField label="Instructions for the auditor" value={form.instructions} onChange={set('instructions')} rows={3} />
      <AiDraftButton purpose="AUDIT_INSTRUCTIONS" title={form.title} existing={form.instructions} onDraft={set('instructions')} />
    </SideSlider>
  );
}
