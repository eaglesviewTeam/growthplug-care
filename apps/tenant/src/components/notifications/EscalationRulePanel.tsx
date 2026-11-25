'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { EscalationRuleView, UserView } from '@growthplug-care/shared-types';
import { CheckboxField, SelectField, SideSlider, TextField, toast } from '@growthplug-care/shared-ui';
import { ESCALATION_TRIGGER_OPTIONS } from '../../constants/notifications';
import type { EscalationRuleFormState } from '../../interfaces/notification.interface';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

interface EscalationRulePanelProps {
  rule: EscalationRuleView | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Create or change one rule: what is late, for how long, and who is told. */
export function EscalationRulePanel({ rule, onClose, onSaved }: EscalationRulePanelProps) {
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState<EscalationRuleFormState>({
    name: rule?.name ?? '',
    trigger: rule?.trigger ?? 'OVERDUE_ACTION',
    afterDays: String(rule?.afterDays ?? 7),
    notifyHomeManager: rule?.notifyHomeManager ?? true,
    notifyRegionalManager: rule?.notifyRegionalManager ?? false,
    notifyUserIds: rule?.notifyUserIds ?? [],
    isActive: rule?.isActive ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <Key extends keyof EscalationRuleFormState>(key: Key) => (value: EscalationRuleFormState[Key]) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data.filter((person) => person.accountStatus !== 'DEACTIVATED'))).catch(() => undefined);
  }, [canViewUsers]);

  const toggleUser = (id: string, checked: boolean) => set('notifyUserIds')(checked ? [...form.notifyUserIds, id] : form.notifyUserIds.filter((entry) => entry !== id));

  async function save() {
    const days = Number(form.afterDays);
    const found = validateFields({ name: form.name }, { name: [rules.required('A name')] });
    if (!Number.isInteger(days) || days < 0 || days > 365) found['afterDays'] = 'Enter a whole number of days from 0 to 365.';
    if (!form.notifyHomeManager && !form.notifyRegionalManager && !form.notifyUserIds.length) found['who'] = 'Choose at least one person or role to tell.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), trigger: form.trigger, afterDays: days, notifyHomeManager: form.notifyHomeManager, notifyRegionalManager: form.notifyRegionalManager, notifyUserIds: form.notifyUserIds, isActive: form.isActive };
      if (rule) await services.notificationSettings.updateEscalationRule(rule.id, payload);
      else await services.notificationSettings.createEscalationRule(payload);
      toast('Escalation rule saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={rule ? 'Change escalation rule' : 'Add an escalation rule'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save rule'}</button></>}>
      <TextField label="Name" value={form.name} onChange={set('name')} error={errors['name']} hint="For example: Tell the regional manager about late actions." required />
      <SelectField label="When" value={form.trigger} onChange={set('trigger')} options={ESCALATION_TRIGGER_OPTIONS} />
      <TextField label="After how many days late?" type="number" value={form.afterDays} onChange={set('afterDays')} error={errors['afterDays']} hint="Each late item is passed on once, on the first morning it has been late this long." />
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
        <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>Who should be told?</legend>
        <CheckboxField label="The care home manager" checked={form.notifyHomeManager} onChange={set('notifyHomeManager')} />
        <CheckboxField label="The regional manager" checked={form.notifyRegionalManager} onChange={set('notifyRegionalManager')} />
        {canViewUsers ? (
          <div style={{ maxHeight: 220, overflowY: 'auto', marginTop: '.5rem' }}>
            {people.map((person) => <CheckboxField key={person.id} label={person.displayName} checked={form.notifyUserIds.includes(person.id)} onChange={(checked) => toggleUser(person.id, checked)} />)}
          </div>
        ) : rule?.notifyUserNames.length ? <p className="muted">Also told: {rule.notifyUserNames.join(', ')}</p> : null}
        {errors['who'] ? <p role="alert" style={{ color: 'var(--danger)', margin: '.4rem 0 0' }}>{errors['who']}</p> : null}
      </fieldset>
      <CheckboxField label="This rule is switched on" checked={form.isActive} onChange={set('isActive')} />
    </SideSlider>
  );
}
