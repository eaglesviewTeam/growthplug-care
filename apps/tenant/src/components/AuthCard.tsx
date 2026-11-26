import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogoMark } from './LogoMark';

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link href="/" className="brand" aria-label="GrowthPlug Care home">
          <LogoMark />
          <div>GrowthPlug Care<small>Every Operation. Every Standard. Every Day.</small></div>
        </Link>
        <h1 style={{ fontSize: '1.45rem' }}>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
        {children}
      </div>
    </main>
  );
}
