'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { BrandLogo, TextField, ThemeButton } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';
import { useAuthStore } from '../../store/auth.store';

export default function AdminLogin() {
  const router = useRouter();
  const signIn = useAuthStore((state) => state.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFields({ email, password }, { email: [rules.email], password: [rules.required('Password')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = await services.platform.login(email, password);
      if (result.token && result.profile) {
        signIn(result.token, result.profile);
        router.replace('/organisations/');
      }
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-theme"><ThemeButton /></div>
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="brand"><BrandLogo width={230} /><small>Platform console</small></div>
        {formError ? <div className="alert r" role="alert">{formError}</div> : null}
        <TextField label="Email" type="email" value={email} onChange={setEmail} error={errors['email']} autoComplete="username" />
        <TextField label="Password" type="password" value={password} onChange={setPassword} error={errors['password']} autoComplete="current-password" />
        <button type="submit" className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
