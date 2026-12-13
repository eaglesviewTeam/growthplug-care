'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { BrandLogo, ThemeButton } from '@growthplug-care/shared-ui';
import { PlatformTabs } from '../../components/PlatformTabs';
import { useAuthStore } from '../../store/auth.store';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, profile, hydrate, signOut } = useAuthStore();
  useEffect(() => {
    if (status === 'loading') void hydrate();
    if (status === 'anonymous') router.replace('/login/');
  }, [status, hydrate, router]);
  if (status !== 'ready') return <div className="auth-page" aria-busy="true"><div className="skeleton" style={{ width: 240, height: 26 }} /></div>;
  return (
    <div className="main">
      <header className="topbar">
        <BrandLogo width={150} />
        <strong className="platform-label">Platform</strong>
        <span className="grow" />
        <span className="muted small-text">{profile?.displayName}</span>
        <ThemeButton />
        <button type="button" className="btn" onClick={() => { signOut(); router.replace('/login/'); }}>Sign out</button>
      </header>
      <PlatformTabs />
      <main className="content">{children}</main>
    </div>
  );
}
