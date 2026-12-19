'use client';

import { useState } from 'react';
import type { UserView } from '@growthplug-care/shared-types';
import { ACCOUNT_STATUS_TONES, ConfirmDialog, SideSlider, StatusFrom, TextField, formatDate, formatDateTime, humanise, toast } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { usePermission } from '../../lib/usePermission';
import { messageOf } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';
import { AssignmentFields, EMPTY_ASSIGNMENT, assignmentProblem, toAssignmentPayload } from './AssignmentFields';

/** One person: their details, where they can act, and whether their account is switched on. */
export function UserPanel({ initial, onClose, onChanged }: { initial: UserView; onClose: () => void; onChanged: () => void }) {
  const myId = useAuthStore((state) => state.profile?.id);
  const canEdit = usePermission('user:edit');
  const canAssign = usePermission('user:assign');
  const canArchive = usePermission('user:archive');
  const [user, setUser] = useState(initial);
  const [form, setForm] = useState({ firstName: initial.firstName, lastName: initial.lastName, jobTitle: initial.jobTitle ?? '', phone: initial.phone ?? '' });
  const [adding, setAdding] = useState(false);
  const [assignment, setAssignment] = useState(EMPTY_ASSIGNMENT);
  const [confirm, setConfirm] = useState<'deactivate' | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<UserView | void>, message: string) {
    setBusy(true);
    try {
      const result = await action();
      if (result) setUser(result);
      toast(message);
      onChanged();
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function addAssignment() {
    const problem = assignmentProblem(assignment);
    if (problem) return toast(problem, 'error');
    const payload = toAssignmentPayload(assignment);
    const alreadyHeld = (user.assignments ?? []).some((entry) => entry.roleId === payload.roleId && entry.scopeType === payload.scopeType
      && (entry.regionId ?? null) === (payload.scopeType === 'REGION' ? payload.regionId ?? null : null)
      && (entry.careHomeId ?? null) === (payload.scopeType === 'CARE_HOME' ? payload.careHomeId ?? null : null));
    if (alreadyHeld) return toast('This person already has that access.', 'error');
    await run(() => services.users.addAssignment(user.id, toAssignmentPayload(assignment)), 'Access added.');
    setAdding(false);
    setAssignment(EMPTY_ASSIGNMENT);
  }

  return (
    <SideSlider title={user.displayName} open onClose={onClose}>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <StatusFrom map={ACCOUNT_STATUS_TONES} value={user.accountStatus} />
        <span className="muted small-text">{user.email}</span>
      </div>
      <p className="muted small-text">Last signed in: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Not yet'} · Two-step sign-in: {user.mfaEnabled ? 'on' : 'off'} · Added {formatDate(user.createdAt)}</p>

      {canEdit ? (
        <>
          <div className="form-grid">
            <TextField label="First name" value={form.firstName} onChange={(firstName) => setForm({ ...form, firstName })} />
            <TextField label="Last name" value={form.lastName} onChange={(lastName) => setForm({ ...form, lastName })} />
            <TextField label="Job title" value={form.jobTitle} onChange={(jobTitle) => setForm({ ...form, jobTitle })} />
            <TextField label="Phone" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
          </div>
          <button type="button" className="btn small" disabled={busy} onClick={() => run(() => services.users.update(user.id, form), 'Details saved.')}>Save details</button>
        </>
      ) : null}

      <h3 style={{ marginTop: '1.4rem' }}>Access</h3>
      {user.assignments?.length ? (
        <ul className="timeline">
          {user.assignments.map((entry) => (
            <li key={entry.id}>
              <div className="grow">
                <strong>{entry.roleName}</strong>
                <div className="cell-sub">
                  {entry.scopeType === 'ORGANISATION' ? 'Whole organisation' : entry.scopeType === 'REGION' ? `Region: ${entry.regionName ?? 'Unknown'}` : entry.careHomeName ?? 'Care home'}
                  {entry.readOnly ? ' · read-only' : ''}{entry.expiresAt ? ` · until ${formatDate(entry.expiresAt)}` : ''}
                </div>
              </div>
              {canAssign ? <button type="button" className="btn small danger" disabled={busy} onClick={() => run(() => services.users.removeAssignment(user.id, entry.id), 'Access removed.')}>Remove</button> : null}
            </li>
          ))}
        </ul>
      ) : <p className="muted">No access yet.</p>}

      {canAssign ? (
        adding ? (
          <div className="card" style={{ marginTop: '.8rem' }}>
            <AssignmentFields value={assignment} onChange={setAssignment} />
            <div className="row"><button type="button" className="btn small primary" onClick={addAssignment} disabled={busy}>Add access</button><button type="button" className="btn small" onClick={() => setAdding(false)}>Cancel</button></div>
          </div>
        ) : <button type="button" className="btn small" onClick={() => setAdding(true)}>＋ Give more access</button>
      ) : null}

      {canArchive || canEdit ? (
        <div className="row" style={{ marginTop: '1.6rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          {user.accountStatus === 'INVITED' && canEdit ? <button type="button" className="btn small" disabled={busy} onClick={() => run(() => services.users.resendInvitation(user.id), 'Invitation sent again.')}>Resend invitation</button> : null}
          {canArchive && user.id !== myId ? (
            user.accountStatus === 'DEACTIVATED'
              ? <button type="button" className="btn small" disabled={busy} onClick={() => run(() => services.users.reactivate(user.id), 'Account switched back on.')}>Switch account back on</button>
              : <button type="button" className="btn small danger" disabled={busy} onClick={() => setConfirm('deactivate')}>Switch account off</button>
          ) : null}
        </div>
      ) : null}
      <ConfirmDialog open={confirm === 'deactivate'} title={`Switch off ${user.displayName}'s account?`} message="They are signed out straight away and cannot sign in until you switch it back on. Their records stay." confirmLabel="Switch off" danger busy={busy} onConfirm={() => run(() => services.users.deactivate(user.id), 'Account switched off.')} onCancel={() => setConfirm(null)} />
      <p className="muted small-text" style={{ marginTop: '1rem' }}>Employment: {humanise(user.employmentStatus)}</p>
    </SideSlider>
  );
}
