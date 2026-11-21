'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { RegionView, UserView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, SelectField, SideSlider, StatusBadge, TextAreaField, TextField, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { useOrganisationPermission, usePermission } from '../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';

function RegionPanel({ region, onClose, onSaved }: { region: RegionView | null; onClose: () => void; onSaved: () => void }) {
  const canViewUsers = usePermission('user:view');
  const [people, setPeople] = useState<UserView[]>([]);
  const [form, setForm] = useState({ name: region?.name ?? '', code: region?.code ?? '', description: region?.description ?? '', managerId: region?.managerId ?? '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    if (canViewUsers) services.users.list(OPTIONS_QUERY).then((result) => setPeople(result.data)).catch(() => undefined);
  }, [canViewUsers]);

  async function save() {
    const found = validateFields(form, { name: [rules.required('The name')], code: region ? [] : [rules.required('A code')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (region) await services.regions.update(region.id, { name: form.name, description: form.description, managerId: form.managerId || null });
      else await services.regions.create({ name: form.name, code: form.code, description: form.description || undefined, managerId: form.managerId || undefined });
      toast('Region saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={region ? region.name : 'Add a region'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <TextField label="Region name" value={form.name} onChange={set('name')} error={errors['name']} required />
      <TextField label="Short code" value={form.code} onChange={set('code')} error={errors['code']} required={!region} disabled={!!region} hint="e.g. SE" />
      <SelectField label="Regional manager" value={form.managerId} onChange={set('managerId')} placeholder="Not set" options={people.map((person) => ({ value: person.id, label: person.displayName }))} />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={3} />
    </SideSlider>
  );
}

export default function RegionsPage() {
  const canManage = useOrganisationPermission('region:create');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const [editing, setEditing] = useState<RegionView | 'new' | null>(null);
  const list = usePaginatedList<RegionView>((query) => services.regions.list(query), filters);
  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search regions…">
        {canManage ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Add region</button> : null}
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={canManage ? setEditing : undefined}
        emptyTitle="No regions yet"
        columns={[
          { key: 'name', header: 'Region', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code}</div></> },
          { key: 'manager', header: 'Regional manager', render: (row) => row.manager?.displayName ?? <span className="muted">Not set</span> },
          { key: 'homes', header: 'Care homes', render: (row) => row.careHomeCount ?? 0 },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.status === 'ACTIVE' ? 'g' : 'n'}>{row.status === 'ACTIVE' ? 'Active' : 'Inactive'}</StatusBadge> },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {editing ? <RegionPanel region={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
    </div>
  );
}
