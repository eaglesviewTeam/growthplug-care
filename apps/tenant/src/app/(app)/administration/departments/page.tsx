'use client';

import { useState } from 'react';
import type { DepartmentView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, Paginator, SelectField, SideSlider, StatusBadge, TextAreaField, TextField, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { usePermission } from '../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';
import { useCareHomeStore } from '../../../../store/care-home.store';

function DepartmentPanel({ department, onClose, onSaved }: { department: DepartmentView | null; onClose: () => void; onSaved: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const [form, setForm] = useState({ name: department?.name ?? '', code: department?.code ?? '', description: department?.description ?? '', careHomeId: department?.careHomeId ?? '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function save() {
    const found = validateFields(form, { name: [rules.required('The name')], code: department ? [] : [rules.required('A code')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (department) await services.departments.update(department.id, { name: form.name, description: form.description });
      else await services.departments.create({ name: form.name, code: form.code, description: form.description || undefined, careHomeId: form.careHomeId || undefined });
      toast('Department saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider title={department ? department.name : 'Add a department'} open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <TextField label="Name" value={form.name} onChange={set('name')} error={errors['name']} required />
      <TextField label="Short code" value={form.code} onChange={set('code')} error={errors['code']} required={!department} disabled={!!department} />
      <SelectField label="Belongs to" value={form.careHomeId} onChange={set('careHomeId')} disabled={!!department} placeholder="The whole organisation" options={homes.map((home) => ({ value: home.id, label: home.name }))} />
      <TextAreaField label="Description" value={form.description} onChange={set('description')} rows={3} />
    </SideSlider>
  );
}

export default function DepartmentsPage() {
  const canCreate = usePermission('department:create');
  const canEdit = usePermission('department:edit');
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const [editing, setEditing] = useState<DepartmentView | 'new' | null>(null);
  const list = usePaginatedList<DepartmentView>((query) => services.departments.list(query), filters);
  return (
    <div className="card flush">
      <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search departments…">
        {canCreate ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Add department</button> : null}
      </ListToolbar>
      <DataTable
        loading={list.loading}
        rows={list.rows}
        rowKey={(row) => row.id}
        onRowClick={canEdit ? setEditing : undefined}
        emptyTitle="No departments yet"
        columns={[
          { key: 'name', header: 'Department', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.code}</div></> },
          { key: 'home', header: 'Belongs to', render: (row) => row.careHome?.name ?? 'Whole organisation' },
          { key: 'manager', header: 'Manager', render: (row) => row.manager?.displayName ?? <span className="muted">Not set</span> },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? 'Active' : 'Inactive'}</StatusBadge> },
        ]}
      />
      <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      {editing ? <DepartmentPanel department={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={list.reload} /> : null}
    </div>
  );
}
