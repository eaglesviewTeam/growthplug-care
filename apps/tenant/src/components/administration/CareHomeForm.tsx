'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { CareHomeView, RegionView, UserView } from '@growthplug-care/shared-types';
import { PageHeader, SelectField, TextField, toDateInput, toast } from '@growthplug-care/shared-ui';
import { HOME_TYPE_OPTIONS, REGISTRATION_STATUS_OPTIONS, SERVICE_TYPE_OPTIONS } from '../../constants/administration';
import { CARE_HOME_NUMBER_FIELDS, CARE_HOME_TEXT_FIELDS } from '../../constants/care-home';
import { OPERATING_STATUS_OPTIONS } from '../../constants/list-filters';
import type { CareHomeLinkInput } from '../../interfaces/care-home.interface';
import { services } from '../../lib/api';
import { useCareHomeStore } from '../../store/care-home.store';
import { useOrganisationPermission, usePermission } from '../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { BuddyNotesCard } from './BuddyNotesCard';
import { CareHomeLinksEditor } from './CareHomeLinksEditor';

const isWebAddress = (value: string) => /^https?:\/\/\S+\.\S+/i.test(value.trim());

/** Adds a care home or changes one, as a full page. The inspection buddy log appears once the home exists. */
export function CareHomeForm({ home }: { home: CareHomeView | null }) {
  const router = useRouter();
  const canCreate = useOrganisationPermission('careHome:create');
  const canEdit = usePermission('careHome:edit', home?.id);
  const canViewRegions = usePermission('region:view');
  const canViewUsers = usePermission('user:view');
  const refreshHomes = useCareHomeStore((state) => state.loadHomes);
  const [regions, setRegions] = useState<RegionView[]>([]);
  const [people, setPeople] = useState<UserView[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [linkErrors, setLinkErrors] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [links, setLinks] = useState<CareHomeLinkInput[]>(() => (home?.links ?? []).map((link) => ({ label: link.label, url: link.url })));
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(CARE_HOME_TEXT_FIELDS.map((field) => [field, (home?.[field] as string | null) ?? ''])),
    ...Object.fromEntries(CARE_HOME_NUMBER_FIELDS.map((field) => [field, String(home?.[field] ?? 0)])),
    regionId: home?.regionId ?? '', homeManagerId: home?.homeManagerId ?? '', deputyManagerId: home?.deputyManagerId ?? '',
    homeType: home?.homeType ?? '', serviceType: home?.serviceType ?? '', registrationStatus: home?.registrationStatus ?? 'PENDING',
    operatingStatus: home?.operatingStatus ?? 'OPEN', registrationDate: toDateInput(home?.registrationDate), openingDate: toDateInput(home?.openingDate),
    inspectionBuddyName: home?.inspectionBuddyName ?? '', inspectionBuddyPhone: home?.inspectionBuddyPhone ?? '', inspectionBuddyEmail: home?.inspectionBuddyEmail ?? '',
  }));
  const set = (key: string) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (canViewRegions) services.regions.list(OPTIONS_QUERY).then((result) => setRegions(result.data)).catch(() => undefined);
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data)).catch(() => undefined);
  }, [canViewRegions, canViewUsers]);

  async function save() {
    const found = validateFields(form, { name: [rules.required('The name')], code: home ? [] : [rules.required('A code')] });
    setErrors(found);
    const kept = links.filter((link) => link.label.trim() || link.url.trim());
    const badLinks: Record<number, string> = {};
    kept.forEach((link, index) => { if (!link.label.trim()) badLinks[index] = 'Say what this link is.'; else if (!isWebAddress(link.url)) badLinks[index] = 'Enter a full web address starting with https://'; });
    setLinkErrors(badLinks);
    if (Object.keys(found).length || Object.keys(badLinks).length) return;
    const payload: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(form)) {
      if (home && key === 'code') continue;
      if ((CARE_HOME_NUMBER_FIELDS as readonly string[]).includes(key)) payload[key] = Number(value) || 0;
      // The buddy fields are sent even when empty, so clearing one removes it.
      else if (value !== '' || key.startsWith('inspectionBuddy')) payload[key] = value;
      else if (['regionId', 'homeManagerId', 'deputyManagerId'].includes(key)) payload[key] = null;
    }
    payload['links'] = kept.map((link) => ({ label: link.label.trim(), url: link.url.trim() }));
    setBusy(true);
    try {
      const saved = home ? await services.careHomes.update(home.id, payload) : await services.careHomes.create(payload);
      toast(home ? 'Care home saved.' : 'Care home added.');
      void refreshHomes();
      // A new home opens again so the inspection buddy log can be used straight away.
      router.push(home ? '/administration/care-homes/' : `/administration/care-homes/edit/?id=${saved.id}`);
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const peopleOptions = people.map((person) => ({ value: person.id, label: person.displayName }));
  const cannotSave = busy || (home ? !canEdit : !canCreate);
  return (
    <>
      <PageHeader
        title={home ? home.name : 'Add a care home'}
        subtitle={home ? `${home.code} · ${home.postcode ?? 'No postcode'}` : 'Set up the home, its contacts and its web pages.'}
        actions={<><Link href="/administration/care-homes/" className="btn">Back</Link><button type="button" className="btn primary" onClick={save} disabled={cannotSave}>{busy ? 'Saving…' : 'Save'}</button></>}
      />
      <div className="card">
        <TextField label="Home name" value={form['name']} onChange={set('name')} error={errors['name']} required />
        <div className="form-grid">
          <TextField label="Short code" value={form['code']} onChange={set('code')} error={errors['code']} required={!home} disabled={!!home} hint="Letters and numbers, e.g. OAK" />
          <SelectField label="Region" value={form['regionId']} onChange={set('regionId')} placeholder="No region" options={regions.map((region) => ({ value: region.id, label: region.name }))} />
          <SelectField label="Home manager" value={form['homeManagerId']} onChange={set('homeManagerId')} placeholder="Not set" options={peopleOptions} />
          <SelectField label="Deputy manager" value={form['deputyManagerId']} onChange={set('deputyManagerId')} placeholder="Not set" options={peopleOptions} />
          <SelectField label="Type of home" value={form['homeType']} onChange={set('homeType')} placeholder="Choose…" options={HOME_TYPE_OPTIONS} />
          <SelectField label="Service" value={form['serviceType']} onChange={set('serviceType')} placeholder="Choose…" options={SERVICE_TYPE_OPTIONS} />
          <TextField label="CQC location ID" value={form['locationRegistration']} onChange={set('locationRegistration')} hint="Looks like 1-115730648. It shows this home's CQC reports under External audits." />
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
      </div>
      <section className="card" aria-labelledby="buddy-title" style={{ marginTop: '1rem' }}>
        <h2 id="buddy-title" style={{ marginTop: 0, fontSize: '1.1rem' }}>CQC inspection buddy <span className="muted small-text">(optional)</span></h2>
        <p className="muted small-text" style={{ marginTop: 0 }}>The person the CQC sends to work with the home and help resolve issues.</p>
        <div className="form-grid">
          <TextField label="Name" value={form['inspectionBuddyName']} onChange={set('inspectionBuddyName')} />
          <TextField label="Phone number" type="tel" value={form['inspectionBuddyPhone']} onChange={set('inspectionBuddyPhone')} />
          <TextField label="Email" type="email" value={form['inspectionBuddyEmail']} onChange={set('inspectionBuddyEmail')} />
        </div>
      </section>
      <section className="card" style={{ marginTop: '1rem' }}>
        <CareHomeLinksEditor links={links} onChange={setLinks} errors={linkErrors} />
      </section>
      {home ? <BuddyNotesCard careHomeId={home.id} canEdit={canEdit} /> : <p className="muted small-text">Once the home is saved you can keep a log of what you send to the inspection buddy.</p>}
      <div className="row" style={{ justifyContent: 'flex-end', gap: '.5rem', marginTop: '1rem' }}>
        <Link href="/administration/care-homes/" className="btn">Cancel</Link>
        <button type="button" className="btn primary" style={{ minHeight: 48 }} onClick={save} disabled={cannotSave}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </>
  );
}
