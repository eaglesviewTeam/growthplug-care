import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo, ThemeButton } from '@growthplug-care/shared-ui';

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-theme"><ThemeButton /></div>
      <div className="auth-card">
        <Link href="/" className="brand" aria-label="GrowthPlug Care home">
          <BrandLogo width={230} />
        </Link>
        <h1 style={{ fontSize: '1.45rem' }}>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
        {children}
      </div>
    </main>
  );
}
