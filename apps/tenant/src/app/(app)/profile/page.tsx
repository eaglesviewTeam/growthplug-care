'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import type { MfaEnrolment, SessionView } from '@growthplug-care/shared-types';
import { PageHeader, TextField, formatDateTime, toast } from '@growthplug-care/shared-ui';
import { MyTrainingBadgesCard } from '../../../components/workforce/TrainingBadgesCard';
import { PolicyBadgesCard } from '../../../components/documents/PolicyBadgesCard';
import { PersonPhotoControls } from '../../../components/PersonPhotoControls';
import { services } from '../../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../../lib/validation';
import { useAuthStore } from '../../../store/auth.store';

function PasswordCard() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFields(form, { currentPassword: [rules.required('Your current password')], newPassword: [rules.password] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await services.auth.changePassword(form.currentPassword, form.newPassword);
      setForm({ currentPassword: '', newPassword: '' });
      toast('Password changed. Other devices have been signed out.');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h3>Change your password</h3>
      <TextField label="Current password" type="password" value={form.currentPassword} onChange={(currentPassword) => setForm({ ...form, currentPassword })} error={errors['currentPassword']} autoComplete="current-password" />
      <TextField label="New password" type="password" value={form.newPassword} onChange={(newPassword) => setForm({ ...form, newPassword })} error={errors['newPassword']} hint="At least 10 characters, with a letter and a number." autoComplete="new-password" />
      <button type="submit" className="btn primary" disabled={busy}>Change password</button>
    </form>
  );
}

function TwoStepCard() {
  const { profile, refreshProfile } = useAuthStore();
  const [enrolment, setEnrolment] = useState<MfaEnrolment | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      await refreshProfile();
      toast(message);
      setEnrolment(null);
      setCode('');
    } catch (error) {
      toast(messageOf(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h3>Two-step sign-in</h3>
      <p className="muted">Adds a 6-digit code from an authenticator app (such as Google Authenticator or Microsoft Authenticator) every time you sign in.</p>
      {profile?.mfaEnabled ? (
        <>
          <p><strong>It is on.</strong> Enter a current code to switch it off.</p>
          <TextField label="6-digit code" value={code} onChange={setCode} maxLength={6} autoComplete="one-time-code" />
          <button type="button" className="btn danger" disabled={busy || code.length !== 6} onClick={() => run(() => services.auth.disableMfa(code), 'Two-step sign-in is off.')}>Switch off</button>
        </>
      ) : enrolment ? (
        <>
          <p>In your authenticator app, add an account using this key, then type the code it shows.</p>
          <p><code style={{ wordBreak: 'break-all', fontSize: '1.05rem' }}>{enrolment.secret}</code></p>
          <TextField label="6-digit code" value={code} onChange={setCode} maxLength={6} autoComplete="one-time-code" />
          <button type="button" className="btn primary" disabled={busy || code.length !== 6} onClick={() => run(() => services.auth.confirmMfa(code), 'Two-step sign-in is on.')}>Confirm and switch on</button>
        </>
      ) : (
        <button type="button" className="btn primary" disabled={busy} onClick={() => services.auth.beginMfa().then(setEnrolment).catch((error) => toast(messageOf(error), 'error'))}>Set up</button>
      )}
    </div>
  );
}

function SessionsCard() {
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const load = useCallback(() => {
    services.auth.sessions().then(setSessions).catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  return (
    <div className="card">
      <div className="row between"><h3 style={{ margin: 0 }}>Where you are signed in</h3><button type="button" className="btn small" onClick={() => services.auth.revokeOtherSessions().then(() => { toast('Signed out everywhere else.'); load(); })}>Sign out everywhere else</button></div>
      <ul className="timeline">
        {sessions.map((session) => (
          <li key={session.id}>
            <div className="grow"><strong>{session.userAgent?.split(')')[0]?.replace('Mozilla/5.0 (', '') ?? 'Unknown device'}</strong><div className="cell-sub">Last active {formatDateTime(session.lastSeenAt)}{session.ipAddress ? ` · ${session.ipAddress}` : ''}</div></div>
            {session.current ? <span className="badge g">This device</span> : <button type="button" className="btn small" onClick={() => services.auth.revokeSession(session.id).then(load)}>Sign out</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NotificationLinkCard() {
  return (
    <div className="card row between" style={{ alignItems: 'center' }}>
      <div><h3 style={{ margin: 0 }}>Notifications</h3><div className="cell-sub">Choose which messages reach you in the app and by email.</div></div>
      <Link href="/notification-settings/" className="btn">Notification settings</Link>
    </div>
  );
}

export default function ProfilePage() {
  const profile = useAuthStore((state) => state.profile);
  return (
    <>
      <PageHeader title="My profile and security" subtitle={`${profile?.displayName} · ${profile?.email}`} />
      {profile ? <PolicyBadgesCard /> : null}
      {profile ? <MyTrainingBadgesCard /> : null}
      {profile ? <div className="card" style={{ marginBottom: '1rem' }}><h3 style={{ marginTop: 0 }}>Your photo</h3><PersonPhotoControls userId={profile.id} name={profile.displayName} size={80} canEdit /></div> : null}
      <div className="grid auto">
        <PasswordCard />
        <TwoStepCard />
      </div>
      <div style={{ marginTop: '1rem' }}><NotificationLinkCard /></div>
      <div style={{ marginTop: '1rem' }}><SessionsCard /></div>
    </>
  );
}
