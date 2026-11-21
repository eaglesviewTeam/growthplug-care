'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { CareHomeView, RegionView, UserView } from '@growthplug-care/shared-types';
import { SelectField, SideSlider, TextField, toDateInput, toast } from '@growthplug-care/shared-ui';
import { HOME_TYPE_OPTIONS, REGISTRATION_STATUS_OPTIONS, SERVICE_TYPE_OPTIONS } from '../../constants/administration';
import { OPERATING_STATUS_OPTIONS } from '../../constants/list-filters';
import { services } from '../../lib/api';
import { useOrganisationPermission, usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

const TEXT_FIELDS = ['name', 'code', 'locationRegistration', 'registeredProvider', 'address', 'postcode', 'phone', 'email', 'timezone'] as const;
const NUMBER_FIELDS = ['registeredBeds', 'operationalBeds', 'currentOccupancy'] as const;

export function CareHomePanel({ home, onClose, onSaved }: { home: CareHomeView | null; onClose: () => void; onSaved: () => void }) {
  const canCreate = useOrganisationPermission('careHome:create');
  const canViewRegions = usePermission('region:view');
  const canViewUsers = usePermission('user:view');
  const [regions, setRegions] = useState<RegionView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, (home?.[field] as string | null) ?? ''])),
    ...Object.fromEntries(NUMBER_FIELDS.map((field) => [field, String(home?.[field] ?? 0)])),
    regionId: home?.regionId ?? '', homeManagerId: home?.homeManagerId ?? '', deputyManagerId: home?.deputyManagerId ?? '',
    homeType: home?.homeType ?? '', serviceType: home?.serviceType ?? '', registrationStatus: home?.registrationStatus ?? 'PENDING',
    operatingStatus: home?.operatingStatus ?? 'OPEN', registrationDate: toDateInput(home?.registrationDate), openingDate: toDateInput(home?.openingDate),
  }));
  const set = (key: string) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewRegions) services.regions.list(OPTIONS_QUERY).then((result) => setRegions(result.data)).catch(() => undefined);
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data)).catch(() => undefined);
  }, [canViewRegions, canViewUsers]);

  async function save() {
    const found = validateFields(form, { name: [rules.required('The name')], code: home ? [] : [rules.required('A code')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    const payload: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(form)) {
      if (home && key === 'code') continue;
      if ((NUMBER_FIELDS as readonly string[]).includes(key)) payload[key] = Number(value) || 0;
      else if (value !== '') payload[key] = value;
      else if (['regionId', 'homeManagerId', 'deputyManagerId'].includes(key)) payload[key] = null;
    }
    setBusy(true);
    try {
      if (home) await services.careHomes.update(home.id, payload);
      else await services.careHomes.create(payload);
      toast(home ? 'Care home saved.' : 'Care home added.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const peopleOptions = people.map((person) => ({ value: person.id, label: person.displayName }));
  return (
    <SideSlider
      title={home ? home.name : 'Add a care home'}
      open
      onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || (!home && !canCreate)}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <TextField label="Home name" value={form['name']} onChange={set('name')} error={errors['name']} required />
      <div className="form-grid">
        <TextField label="Short code" value={form['code']} onChange={set('code')} error={errors['code']} required={!home} disabled={!!home} hint="Letters and numbers, e.g. OAK" />
        <SelectField label="Region" value={form['regionId']} onChange={set('regionId')} placeholder="No region" options={regions.map((region) => ({ value: region.id, label: region.name }))} />
        <SelectField label="Home manager" value={form['homeManagerId']} onChange={set('homeManagerId')} placeholder="Not set" options={peopleOptions} />
        <SelectField label="Deputy manager" value={form['deputyManagerId']} onChange={set('deputyManagerId')} placeholder="Not set" options={peopleOptions} />
        <SelectField label="Type of home" value={form['homeType']} onChange={set('homeType')} placeholder="Choose…" options={HOME_TYPE_OPTIONS} />
        <SelectField label="Service" value={form['serviceType']} onChange={set('serviceType')} placeholder="Choose…" options={SERVICE_TYPE_OPTIONS} />
        <TextField label="CQC location ID" value={form['locationRegistration']} onChange={set('locationRegistration')} />
        <TextField label="Registered provider" value={form['registeredProvider']} onChange={set('registeredProvider')} />
        <SelectField label="Registration" value={form['registrationStatus']} onChange={set('registrationStatus')} options={REGISTRATION_STATUS_OPTIONS} />
        <SelectField label="Operating status" value={form['operatingStatus']} onChange={set('operatingStatus')} options={OPERATING_STATUS_OPTIONS} />
        <TextField label="Registered beds" type="number" value={form['registeredBeds']} onChange={set('registeredBeds')} />
        <TextField label="Operational beds" type="number" value={form['operationalBeds']} onChange={set('operationalBeds')} />
        <TextField label="Current occupancy" type="number" value={form['currentOccupancy']} onChange={set('currentOccupancy')} />
        <TextField label="Opening date" type="date" value={form['openingDate']} onChange={set('openingDate')} />
      </div>
      <TextField label="Address" value={form['address']} onChange={set('address')} />
      <div className="form-grid">
        <TextField label="Postcode" value={form['postcode']} onChange={set('postcode')} />
        <TextField label="Telephone" type="tel" value={form['phone']} onChange={set('phone')} />
        <TextField label="Email" type="email" value={form['email']} onChange={set('email')} />
      </div>
    </SideSlider>
  );
}
