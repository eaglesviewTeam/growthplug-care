'use client';

import { useState } from 'react';
import type { PlatformAdminCreated, PlatformAdminView } from '@growthplug-care/shared-types';
import { DataTable, ListToolbar, ModalDialog, PageHeader, Paginator, SideSlider, StatusBadge, TextField, formatDateTime, toast, usePaginatedList } from '@growthplug-care/shared-ui';
import { services } from '../../../lib/api';
import { useAuthStore } from '../../../store/auth.store';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../lib/validation';

function CreatePanel({ onClose, onCreated }: { onClose: () => void; onCreated: (result: PlatformAdminCreated) => void }) {
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  async function save() {
    const found = validateFields(form, { name: [rules.required('The name')], email: [rules.email] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      onCreated(await services.platform.createAdmin(form));
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <SideSlider title="New platform user" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Creating…' : 'Create'}</button></>}>
      <TextField label="Full name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} error={errors['name']} required />
      <TextField label="Email" type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} error={errors['email']} required hint="A temporary password is shown once after creating." />
    </SideSlider>
  );
}

export default function PlatformUsersPage() {
  const me = useAuthStore((state) => state.profile);
  const [filters, setFilters] = useState<Record<string, string>>({ search: '' });
  const [creating, setCreating] = useState(false);
  const [issued, setIssued] = useState<PlatformAdminCreated | null>(null);
  const list = usePaginatedList<PlatformAdminView>((query) => services.platform.admins(query), filters);

  async function toggle(row: PlatformAdminView) {
    try {
      await services.platform.setAdminActive(row.id, !row.isActive);
      toast(`${row.name} is now ${row.isActive ? 'deactivated' : 'active'}.`);
      list.reload();
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }
  async function reset(row: PlatformAdminView) {
    try {
      setIssued(await services.platform.resetAdminPassword(row.id));
    } catch (error) {
      toast(messageOf(error), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Platform users" subtitle="People who can manage every organisation." actions={<button type="button" className="btn primary" onClick={() => setCreating(true)}>＋ New platform user</button>} />
      <div className="card flush">
        <ListToolbar values={filters} onChange={setFilters} searchPlaceholder="Search platform users…" />
        <DataTable
          loading={list.loading}
          rows={list.rows}
          rowKey={(row) => row.id}
          emptyTitle="No platform users"
          columns={[
            { key: 'name', header: 'Name', render: (row) => <><div className="cell-title">{row.name}{row.id === me?.id ? ' (you)' : ''}</div><div className="cell-sub">{row.email}</div></> },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge tone={row.isActive ? 'g' : 'n'}>{row.isActive ? 'Active' : 'Deactivated'}</StatusBadge> },
            { key: 'login', header: 'Last sign-in', render: (row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt) : 'Never') },
            {
              key: 'actions',
              header: '',
              render: (row) => (
                <div className="row-actions">
                  <button type="button" className="btn small" onClick={() => reset(row)}>Reset password</button>
                  {row.id !== me?.id ? <button type="button" className="btn small" onClick={() => toggle(row)}>{row.isActive ? 'Deactivate' : 'Reactivate'}</button> : null}
                </div>
              ),
            },
          ]}
        />
        <Paginator page={list.page} totalPages={list.totalPages} totalItems={list.totalItems} limit={list.meta?.limit} onPageChange={list.setPage} />
      </div>
      {creating ? <CreatePanel onClose={() => setCreating(false)} onCreated={(result) => { setIssued(result); list.reload(); }} /> : null}
      {issued ? (
        <ModalDialog title="Temporary password" open onClose={() => setIssued(null)} footer={<button type="button" className="btn primary" onClick={() => setIssued(null)}>Done</button>}>
          <p>Give this to <strong>{issued.admin.name}</strong> ({issued.admin.email}). It is shown only now.</p>
          <p><code>{issued.temporaryPassword}</code></p>
        </ModalDialog>
      ) : null}
    </>
  );
}
