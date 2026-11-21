'use client';

import { useEffect, useState } from 'react';
import type { OrganisationView } from '@growthplug-care/shared-types';
import { TextAreaField, TextField, formatDate, humanise, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';
import { useAuthStore } from '../../../../store/auth.store';

const FIELDS = ['legalName', 'tradingName', 'registrationNumber', 'providerRegistration', 'registeredAddress', 'contactEmail', 'contactPhone', 'website', 'timezone'] as const;

export default function OrganisationPage() {
  const canEdit = useOrganisationPermission('organisation:edit');
  const refreshProfile = useAuthStore((state) => state.refreshProfile);
  const [organisation, setOrganisation] = useState<OrganisationView | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    services.organisation.get().then((row) => {
      setOrganisation(row);
      setForm(Object.fromEntries(FIELDS.map((field) => [field, (row[field] as string | null) ?? ''])));
    }).catch((error) => toast(messageOf(error), 'error'));
  }, []);

  async function save() {
    const found = validateFields(form, { legalName: [rules.required('The legal name')], contactEmail: [rules.email] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      setOrganisation(await services.organisation.update(form));
      await refreshProfile();
      toast('Organisation details saved.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (!organisation) return <div className="skeleton" style={{ height: 240 }} aria-busy="true" />;
  const set = (key: string) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <div className="grid two">
      <div className="card">
        <div className="form-grid">
          <TextField label="Legal name" value={form['legalName']} onChange={set('legalName')} error={errors['legalName']} required disabled={!canEdit} />
          <TextField label="Trading name" value={form['tradingName']} onChange={set('tradingName')} disabled={!canEdit} />
          <TextField label="Company registration number" value={form['registrationNumber']} onChange={set('registrationNumber')} disabled={!canEdit} />
          <TextField label="CQC provider ID" value={form['providerRegistration']} onChange={set('providerRegistration')} disabled={!canEdit} />
          <TextField label="Contact email" type="email" value={form['contactEmail']} onChange={set('contactEmail')} error={errors['contactEmail']} required disabled={!canEdit} />
          <TextField label="Contact phone" type="tel" value={form['contactPhone']} onChange={set('contactPhone')} disabled={!canEdit} />
          <TextField label="Website" value={form['website']} onChange={set('website')} disabled={!canEdit} />
          <TextField label="Time zone" value={form['timezone']} onChange={set('timezone')} disabled={!canEdit} />
        </div>
        <TextAreaField label="Registered address" value={form['registeredAddress']} onChange={set('registeredAddress')} rows={2} />
        {canEdit ? <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button> : <p className="muted">Only organisation-wide administrators can change these details.</p>}
      </div>
      <div className="card">
        <h3>Your subscription</h3>
        <p><strong>{humanise(organisation.subscriptionPackage)}</strong><br /><span className="muted">Status: {humanise(organisation.subscriptionStatus)}</span></p>
        <p className="muted small-text">Customer since {formatDate(organisation.createdAt)}. Modules are switched on by GrowthPlug when your package changes.</p>
      </div>
    </div>
  );
}
