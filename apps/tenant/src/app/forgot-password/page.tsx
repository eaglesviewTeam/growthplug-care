'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { TextField } from '@growthplug-care/shared-ui';
import { AuthCard } from '../../components/AuthCard';
import { services } from '../../lib/api';
import { messageOf, rules, validateFields } from '../../lib/validation';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateFields({ email }, { email: [rules.email] });
    setError(found['email'] ?? '');
    if (found['email']) return;
    setBusy(true);
    try {
      await services.auth.forgotPassword(email);
      setSent(true);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Reset your password" subtitle={sent ? undefined : 'We will email you a link to choose a new one.'}>
      {sent ? (
        <div className="alert g" role="status">If that email has an account, a reset link is on its way. It works once and expires soon.</div>
      ) : (
        <form onSubmit={submit} noValidate>
          <TextField label="Email" type="email" value={email} onChange={setEmail} error={error} autoComplete="username" />
          <button type="submit" className="btn primary" style={{ width: '100%' }} disabled={busy}>{busy ? 'Sending…' : 'Send the link'}</button>
        </form>
      )}
      <p style={{ textAlign: 'center' }}><Link href="/login/">Back to sign in</Link></p>
    </AuthCard>
  );
}
