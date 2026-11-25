'use client';

import { useEffect, useState } from 'react';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import type { CorrectiveActionDetail, InsightDetail, RiskDetail, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextAreaField, TextField, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';

const SCALE = [1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: String(value) }));

function usePeople() {
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);
  return people;
}

interface PanelProps {
  insight: InsightDetail;
  onClose: () => void;
}

/** The system's suggested action, for the person to read, change and confirm. */
export function ConvertActionPanel({ insight, onClose, onDone }: PanelProps & { onDone: (action: CorrectiveActionDetail) => void }) {
  const people = usePeople();
  const [form, setForm] = useState({ title: insight.draftAction?.title ?? `Follow up: ${insight.title}`.slice(0, 160), description: insight.draftAction?.description ?? insight.summary, ownerId: '', dueDate: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (form.title.trim().length < 3) return setError('Give the action a short title.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { title: form.title, description: form.description };
      if (form.ownerId) payload['ownerId'] = form.ownerId;
      if (form.dueDate) payload['dueDate'] = form.dueDate;
      const created = await services.insights.convertToAction(insight.id, payload);
      toast(`${created.reference} raised.`);
      onDone(created);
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
      <div className="alert b"><span>This is a suggestion from the system. Change anything you like; nothing is created until you press “Raise action”.</span></div>
      <TextField label="What needs to be done?" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Details" value={form.description} onChange={set('description')} rows={4} />
      <div className="form-grid">
        {people.length ? <SelectField label="Owner" value={form.ownerId} onChange={set('ownerId')} placeholder="Assign later" options={people.map((person) => ({ value: person.id, label: person.displayName }))} /> : null}
        <TextField label="Due by" type="date" value={form.dueDate} onChange={set('dueDate')} hint="Left empty, the due date follows the priority." />
      </div>
    </SideSlider>
  );
}

/** The system's proposed risk, for the person to read, change and confirm before it joins the register. */
export function AcceptRiskPanel({ insight, onClose, onDone }: PanelProps & { onDone: (risk: RiskDetail) => void }) {
  const people = usePeople();
  const draft = insight.draftRisk;
  const [form, setForm] = useState({ title: draft?.title ?? '', description: draft?.description ?? '', likelihood: String(draft?.likelihood ?? 3), impact: String(draft?.impact ?? 3), ownerId: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    if (form.title.trim().length < 3) return setError('Give the risk a short title.');
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { title: form.title, description: form.description, likelihood: Number(form.likelihood), impact: Number(form.impact) };
      if (form.ownerId) payload['ownerId'] = form.ownerId;
      const created = await services.insights.acceptRisk(insight.id, payload);
      toast(`${created.reference} added to the risk register.`);
      onDone(created);
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Add to the risk register" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Add risk'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <div className="alert b"><span>This is a suggestion from the system, in the “{draft?.category}” category. Check the wording and the scores. Nothing is added until you press “Add risk”.</span></div>
      <TextField label="Risk title" value={form.title} onChange={set('title')} required />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={4} />
      <div className="form-grid">
        <SelectField label="How likely is it? (1 to 5)" value={form.likelihood} onChange={set('likelihood')} options={SCALE} />
        <SelectField label="How serious would it be? (1 to 5)" value={form.impact} onChange={set('impact')} options={SCALE} />
      </div>
      {people.length ? <SelectField label="Risk owner" value={form.ownerId} onChange={set('ownerId')} placeholder="Me" options={people.map((person) => ({ value: person.id, label: person.displayName }))} hint="The owner needs permission to edit risks at this home." /> : null}
    </SideSlider>
  );
}

/** A reason is required, so a dismissal can be understood later. */
export function DismissPanel({ insight, onClose, onDone }: PanelProps & { onDone: (updated: InsightDetail) => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (reason.trim().length < 3) return setError('Say briefly why this does not need action.');
    setBusy(true);
    try {
      onDone(await services.insights.dismiss(insight.id, reason.trim()));
      toast('Insight dismissed.');
      onClose();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="Dismiss this insight" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn danger" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Dismiss'}</button></>}>
      {error ? <div className="alert r" role="alert">{error}</div> : null}
      <p className="muted">It will not come back unless it gets more serious.</p>
      <TextAreaField label="Why does this not need action?" value={reason} onChange={setReason} rows={3} required />
    </SideSlider>
  );
}
