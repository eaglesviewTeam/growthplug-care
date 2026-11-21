'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import type { InvitationDetails } from '@growthplug-care/shared-types';
import { TextField } from '@growthplug-care/shared-ui';
import { AuthCard } from '../../components/AuthCard';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';

function InviteForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const signIn = useAuthStore((state) => state.signIn);
  const [details, setDetails] = useState<InvitationDetails | null>(null);
  const [problem, setProblem] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return setProblem('This link is missing its code. Open it again from your email.');
    services.auth.verifyInvitation(token).then(setDetails).catch((error) => setProblem(messageOf(error)));
  }, [token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFields({ password, confirm }, { password: [rules.password], confirm: [(value) => (value === password ? null : 'The passwords do not match.')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = await services.auth.acceptInvitation(token, password);
      if (result.token && result.profile) {
        signIn(result.token, result.profile);
        router.replace('/overview/');
      }
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  if (problem && !details) {
    return (
      <AuthCard title="This link cannot be used" subtitle={problem}>
        <Link className="btn" href="/login/">Back to sign in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={details ? `Welcome, ${details.displayName.split(' ')[0]}` : 'One moment…'} subtitle={details ? `Choose a password to join ${details.organisationName}.` : undefined}>
      {details ? (
        <form onSubmit={submit} noValidate>
          {problem ? <div className="alert r" role="alert">{problem}</div> : null}
          <TextField label="Password" type="password" value={password} onChange={setPassword} error={errors['password']} hint="At least 10 characters, with a letter and a number." autoComplete="new-password" />
          <TextField label="Confirm password" type="password" value={confirm} onChange={setConfirm} error={errors['confirm']} autoComplete="new-password" />
          <button type="submit" className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Saving…' : 'Activate my account'}</button>
        </form>
      ) : null}
    </AuthCard>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteForm />
    </Suspense>
  );
}
