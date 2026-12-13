'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { OrganisationView } from '@growthplug-care/shared-types';
import {
  DataTable,
  ListToolbar,
  PageHeader,
  Paginator,
  SelectField,
  SideSlider,
  StatusBadge,
  TextField,
  formatDate,
  humanise,
  toast,
  usePaginatedList,
} from '@growthplug-care/shared-ui';
import { SUBSCRIPTION_PACKAGES, ORGANISATION_STATUSES } from '@growthplug-care/shared-types';
import { services } from '../../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../lib/validation';

const PACKAGE_OPTIONS = SUBSCRIPTION_PACKAGES.map((value) => ({ value, label: humanise(value) }));
const STATUS_OPTIONS = ORGANISATION_STATUSES.map((value) => ({ value, label: humanise(value) }));
const EMPTY = { legalName: '', tradingName: '', contactEmail: '', subscriptionPackage: 'GOVERNANCE_COMPLIANCE', firstName: '', lastName: '', adminEmail: '' };

function CreatePanel({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, {
      legalName: [rules.required('The legal name')], contactEmail: [rules.email], firstName: [rules.required('First name')], lastName: [rules.required('Last name')], adminEmail: [rules.email],
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await services.platform.createOrganisation({
        legalName: form.legalName, tradingName: form.tradingName || undefined, contactEmail: form.contactEmail, subscriptionPackage: form.subscriptionPackage,
        administrator: { firstName: form.firstName, lastName: form.lastName, email: form.adminEmail },
      });
      toast('Organisation created. The administrator has been emailed an invitation.');
      onCreated();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title="New organisation" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Creating…' : 'Create'}</button></>}>
      <TextField label="Legal name" value={form.legalName} onChange={set('legalName')} error={errors['legalName']} required />
      <TextField label="Trading name" value={form.tradingName} onChange={set('tradingName')} />
      <TextField label="Contact email" type="email" value={form.contactEmail} onChange={set('contactEmail')} error={errors['contactEmail']} required />
      <SelectField label="Package" value={form.subscriptionPackage} onChange={set('subscriptionPackage')} options={PACKAGE_OPTIONS} />
      <h3>First administrator</h3>
      <div className="form-grid">
        <TextField label="First name" value={form.firstName} onChange={set('firstName')} error={errors['firstName']} required />
        <TextField label="Last name" value={form.lastName} onChange={set('lastName')} error={errors['lastName']} required />
      </div>
      <TextField label="Email" type="email" value={form.adminEmail} onChange={set('adminEmail')} error={errors['adminEmail']} required hint="They receive a link to set their password." />
    </SideSlider>
  );
}

export default function OrganisationsPage() {
  const [filters, setFilters] = useState<Record<string, string>>({ search: '', status: '' });
  const [creating, setCreating] = useState(false);
  const list = usePaginatedList<OrganisationView>((query) => services.platform.organisations(query), filters);

  async function setStatus(row: OrganisationView, status: string) {
    try {
      await services.platform.setOrganisationStatus(row.id, status);
      toast(`${row.legalName} is now ${status.toLowerCase()}.`);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Organisations" subtitle="Every care group using GrowthPlug Care." actions={<button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ New organisation</button>} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search organisations…" filters={[{ key: 'status', label: 'statuses', options: STATUS_OPTIONS }]} />
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No organisations yet"
          columns={[
            { key: 'name', header: 'Organisation', render: (row) => <><div className="cell-title"><Link href={`/organisations/detail/?id=${row.id}`}>{row.legalName}</Link></div><div className="cell-sub">{row.contactEmail}</div></> },
            { key: 'package', header: 'Package', render: (row) => humanise(row.subscriptionPackage) },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.status === 'ACTIVE' ? 'g' : row.status === 'SUSPENDED' ? 'a' : 'n'}>{humanise(row.status)}</StatusBadge> },
            { key: 'created', header: 'Created', render: (row) => formatDate(row.createdAt) },
            {
              key: 'actions',
              header: '',
              render: (row) => row.status === 'ACTIVE'
                ? <button type="button" className="btn small" onClick={() => setStatus(row, 'SUSPENDED')}>Suspend</button>
                : <button type="button" className="btn small" onClick={() => setStatus(row, 'ACTIVE')}>Reactivate</button>,
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <CreatePanel onClose={() => setCreating(false)} onCreated={list.reload} /> : null}
    </>
  );
}
