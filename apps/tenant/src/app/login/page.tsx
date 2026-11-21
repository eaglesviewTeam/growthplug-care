'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { TextField } from '@growthplug-care/shared-ui';
import { AuthCard } from '../../components/AuthCard';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';

function LoginForm() {
  const router = useRouter();
  const expired = useSearchParams().get('expired');
  const { status, hydrate, signIn } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState(expired ? 'Your session ended. Please sign in again.' : '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'loading') void hydrate();
    if (status === 'ready') router.replace('/overview/');
  }, [status, hydrate, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    const found = challenge ? validateFields({ code }, { code: [rules.required('The code')] }) : validateFields({ email, password }, { email: [rules.email], password: [rules.required('Password')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = challenge ? await services.auth.verifyMfa(challenge, code) : await services.auth.login(email, password);
      if (result.mfaRequired && result.mfaChallengeToken) {
        setChallenge(result.mfaChallengeToken);
      } else if (result.token && result.profile) {
        signIn(result.token, result.profile);
        router.replace('/overview/');
      }
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={challenge ? 'Enter your code' : 'Welcome back'} subtitle={challenge ? 'Open your authenticator app and type the 6-digit code.' : 'Sign in to see how your homes are doing today.'}>
      <form onSubmit={submit} noValidate>
        {formError ? <div className="alert r" role="alert">{formError}</div> : null}
        {challenge ? (
          <TextField label="6-digit code" value={code} onChange={setCode} error={errors['code']} autoComplete="one-time-code" maxLength={6} />
        ) : (
          <>
            <TextField label="Email" type="email" value={email} onChange={setEmail} error={errors['email']} autoComplete="username" />
            <TextField label="Password" type="password" value={password} onChange={setPassword} error={errors['password']} autoComplete="current-password" />
          </>
        )}
        <button type="submit" className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : challenge ? 'Verify' : 'Sign in'}</button>
        {!challenge ? <p style={{ textAlign: 'center' }}><Link href="/forgot-password/">Forgotten your password?</Link></p> : null}
      </form>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
