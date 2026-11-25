'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useCallback, useEffect, useState } from 'react';
import type { IncidentCategoryView, IncidentEscalationRuleView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, RISK_LEVEL_TONES, SelectField, SideSlider, StatusBadge, TextField, toast } from '@growthplug-care/shared-ui';
import { RISK_LEVEL_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { messageOf } from '../../lib/validation';

interface RuleForm {
  name: string;
  minimumSeverity: string;
  categoryId: string;
  notifyHomeManager: boolean;
  notifyUserIds: string[];
  requireExternalReview: boolean;
  isActive: boolean;
}

const EMPTY: RuleForm = { name: '', minimumSeverity: 'CRITICAL', categoryId: '', notifyHomeManager: true, notifyUserIds: [], requireExternalReview: false, isActive: true };

/** Who is told, and what is asked, when an incident is serious enough. */
export function EscalationRuleSettings() {
  const [rules, setRules] = useState<IncidentEscalationRuleView[]>([]);
  const [categories, setCategories] = useState<IncidentCategoryView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ id: string | null; form: RuleForm } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    services.incidents.escalationRules().then(setRules).catch((error) => toast(messageOf(error), 'error')).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    services.incidents.categories().then(setCategories).catch(() => undefined);
    services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus === 'ACTIVE'))).catch(() => undefined);
  }, [load]);

  async function save() {
    if (!editing || editing.form.name.trim().length < 2) return toast('Give the rule a name.', 'error');
    setBusy(true);
    const { form } = editing;
    const payload = { ...form, categoryId: form.categoryId || null };
    try {
      if (editing.id) await services.incidents.updateEscalationRule(editing.id, payload);
      else await services.incidents.createEscalationRule(payload);
      toast('Rule saved.');
      setEditing(null);
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(rule: IncidentEscalationRuleView) {
    try {
      await services.incidents.deleteEscalationRule(rule.id);
      toast('Rule removed.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  const change = (patch: Partial<RuleForm>) => setEditing((current) => (current ? { ...current, form: { ...current.form, ...patch } } : current));
  const toggleUser = (id: string) => editing && change({ notifyUserIds: editing.form.notifyUserIds.includes(id) ? editing.form.notifyUserIds.filter((entry) => entry !== id) : [...editing.form.notifyUserIds, id] });

  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Escalation rules</h3><button type="button" className="btn small primary" onClick={() => setEditing({ id: null, form: EMPTY })}>＋ Add a rule</button></div>
      <p className="muted small-text">When an incident reaches the severity in a rule, the people named are told straight away. Everyone who can close incidents in that home is always told. With no rules, a critical incident still tells the home manager.</p>
      {loading ? <div className="skeleton" style={{ height: 60 }} /> : !rules.length ? <p className="muted">No rules yet.</p> : (
        <ul className="timeline">
          {rules.map((rule) => (
            <li key={rule.id}>
              <div className="grow">
                <strong>{rule.name}</strong>
                <div className="cell-sub">
                  {RISK_LEVEL_TONES[rule.minimumSeverity]?.label} or worse{rule.categoryName ? ` · ${rule.categoryName} only` : ''}{rule.notifyHomeManager ? ' · home manager' : ''}{rule.notifyUserNames.length ? ` · ${rule.notifyUserNames.join(', ')}` : ''}{rule.requireExternalReview ? ' · check for outside reporting' : ''}
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                {!rule.isActive ? <StatusBadge tone="n">Off</StatusBadge> : null}
                <button type="button" className="btn small" onClick={() => setEditing({ id: rule.id, form: { name: rule.name, minimumSeverity: rule.minimumSeverity, categoryId: rule.categoryId ?? '', notifyHomeManager: rule.notifyHomeManager, notifyUserIds: rule.notifyUserIds, requireExternalReview: rule.requireExternalReview, isActive: rule.isActive } })}>Edit</button>
                <button type="button" className="btn small danger" onClick={() => remove(rule)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <SideSlider title={editing.id ? 'Edit rule' : 'New escalation rule'} open onClose={() => setEditing(null)} footer={<><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save rule'}</button></>}>
          <TextField label="Rule name" value={editing.form.name} onChange={(name) => change({ name })} maxLength={120} required />
          <SelectField label="Applies from this severity" value={editing.form.minimumSeverity} onChange={(minimumSeverity) => change({ minimumSeverity })} options={RISK_LEVEL_OPTIONS} />
          <SelectField label="Only for this category (optional)" value={editing.form.categoryId} onChange={(categoryId) => change({ categoryId })} options={categories.map((category) => ({ value: category.id, label: category.name }))} placeholder="Every category" />
          <CheckboxField label="Tell the home manager" checked={editing.form.notifyHomeManager} onChange={(notifyHomeManager) => change({ notifyHomeManager })} />
          <CheckboxField label="Ask for a check on outside reporting" checked={editing.form.requireExternalReview} onChange={(requireExternalReview) => change({ requireExternalReview })} />
          <CheckboxField label="Rule is switched on" checked={editing.form.isActive} onChange={(isActive) => change({ isActive })} />
          <fieldset style={{ border: 0, padding: 0 }}>
            <legend><strong>Also tell</strong></legend>
            {people.map((person) => <CheckboxField key={person.id} label={person.displayName} checked={editing.form.notifyUserIds.includes(person.id)} onChange={() => toggleUser(person.id)} />)}
          </fieldset>
        </SideSlider>
      ) : null}
    </div>
  );
}
