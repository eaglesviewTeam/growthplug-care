'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useState } from 'react';
import { TextField, toast } from '@growthplug-care/shared-ui';
import { AuthCard } from '../../components/AuthCard';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields, type FieldErrors } from '../../lib/validation';

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFields({ password, confirm }, { password: [rules.password], confirm: [(value) => (value === password ? null : 'The passwords do not match.')] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await services.auth.resetPassword(token, password);
      toast('Password changed. Please sign in.');
      router.replace('/login/');
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={submit} noValidate>
        {formError ? <div className="alert r" role="alert">{formError}</div> : null}
        <TextField label="New password" type="password" value={password} onChange={setPassword} error={errors['password']} hint="At least 10 characters, with a letter and a number." autoComplete="new-password" />
        <TextField label="Confirm password" type="password" value={confirm} onChange={setConfirm} error={errors['confirm']} autoComplete="new-password" />
        <button type="submit" className="btn primary" style={{ width: '100%' }} disabled={busy || !token}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
      <p style={{ textAlign: 'center' }}><Link href="/login/">Back to sign in</Link></p>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
