'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PermissionAction, PermissionKey, RoleView } from '@growthplug-care/shared-types';
import { ConfirmDialog, SideSlider, StatusBadge, TextAreaField, TextField, humanise, toast } from '@growthplug-care/shared-ui';
import { services } from '../../../../lib/api';
import { useOrganisationPermission } from '../../../../lib/usePermission';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../../lib/validation';
import type { ResourceCatalogue } from '@growthplug-care/shared-services';

const LOCKED_ROLE = 'organisation_administrator';

function RolePanel({ role, catalogue, readOnly, onClose, onSaved }: { role: RoleView | null; catalogue: ResourceCatalogue; readOnly: boolean; onClose: () => void; onSaved: () => void }) {
  const locked = role?.key === LOCKED_ROLE;
  const [form, setForm] = useState({ name: role?.name ?? '', description: role?.description ?? '' });
  const [granted, setGranted] = useState<Set<string>>(new Set(role?.permissions ?? []));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const disabled = readOnly || locked;

  const toggle = (key: string) => setGranted((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  async function save() {
    const found = validateFields(form, { name: [rules.required('A name')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { name: form.name, description: form.description || undefined, ...(locked ? {} : { permissions: [...granted] }) };
      if (role) await services.roles.update(role.id, payload);
      else await services.roles.create({ ...payload, permissions: [...granted] });
      toast('Role saved.');
      onSaved();
      onClose();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SideSlider
      title={role ? role.name : 'Create a role'}
      open
      onClose={onClose}
      footer={readOnly ? undefined : <><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save role'}</button></>}
    >
      {locked ? <div className="alert b"><span>This role always has every permission, so the organisation can never be locked out.</span></div> : null}
      <TextField label="Role name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors['name']} disabled={readOnly} required />
      <TextAreaField label="What is it for?" value={form.description} onChange={(description) => setForm({ ...form, description })} rows={2} />
      <h3>What this role can do</h3>
      <p className="muted small-text">Tick what people with this role may do. They only ever act in the homes they are assigned to.</p>
      <div className="stack" style={{ gap: '.9rem' }}>
        {catalogue.resources.map((resource) => (
          <fieldset key={resource.resource} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '.6rem .9rem' }}>
            <legend style={{ fontWeight: 600, padding: '0 .4rem' }}>{resource.label}</legend>
            <div className="row" style={{ gap: '.4rem 1.1rem' }}>
              {resource.actions.map((action: PermissionAction) => {
                const key: PermissionKey = `${resource.resource}:${action}` as PermissionKey;
                return (
                  <label key={key} className="check">
                    <input type="checkbox" checked={locked || granted.has(key)} disabled={disabled} onChange={() => toggle(key)} />
                    {humanise(action)}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </SideSlider>
  );
}

export default function RolesPage() {
  const canManage = useOrganisationPermission('role:edit');
  const [roles, setRoles] = useState<RoleView[]>([]);
  const [catalogue, setCatalogue] = useState<ResourceCatalogue | null>(null);
  const [editing, setEditing] = useState<RoleView | 'new' | null>(null);
  const [removing, setRemoving] = useState<RoleView | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    Promise.all([services.roles.list(), services.roles.catalogue()])
      .then(([rows, resources]) => {
        setRoles(rows);
        setCatalogue(resources);
      })
      .catch((error) => toast(messageOf(error), 'error'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  async function remove() {
    if (!removing) return;
    try {
      await services.roles.remove(removing.id);
      toast('Role deleted.');
      load();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setRemoving(null);
    }
  }

  if (loading) return <div className="skeleton" style={{ height: 200 }} aria-busy="true" />;
  return (
    <>
      <div className="row between" style={{ marginBottom: '1rem' }}>
        <p className="muted" style={{ margin: 0 }}>Roles are sets of permissions. Edit them to suit how your organisation works.</p>
        {canManage ? <button type="button" className="btn primary" onClick={() => setEditing('new')}>＋ Create a role</button> : null}
      </div>
      <div className="grid auto">
        {roles.map((role) => (
          <div key={role.id} className="card">
            <div className="row between"><h3 style={{ margin: 0 }}>{role.name}</h3>{role.isSystem ? <StatusBadge tone="n">Built-in</StatusBadge> : null}</div>
            <p className="muted" style={{ minHeight: '3em' }}>{role.description ?? 'No description.'}</p>
            <div className="muted small-text">{role.permissions.length} permissions · {role.userCount ?? 0} people</div>
            <div className="row" style={{ marginTop: '.8rem' }}>
              <button type="button" className="btn small" onClick={() => setEditing(role)}>{canManage ? 'Edit' : 'View'}</button>
              {canManage && !role.isSystem ? <button type="button" className="btn small danger" onClick={() => setRemoving(role)}>Delete</button> : null}
            </div>
          </div>
        ))}
      </div>
      {editing && catalogue ? <RolePanel role={editing === 'new' ? null : editing} catalogue={catalogue} readOnly={!canManage} onClose={() => setEditing(null)} onSaved={load} /> : null}
      <ConfirmDialog open={!!removing} title={`Delete “${removing?.name}”?`} message="This cannot be undone. A role that people still hold cannot be deleted." confirmLabel="Delete" danger onConfirm={remove} onCancel={() => setRemoving(null)} />
    </>
  );
}
