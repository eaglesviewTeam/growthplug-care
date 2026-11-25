'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Sidebar } from '../../components/Sidebar';
import { Topbar } from '../../components/Topbar';
import { useAuthStore } from '../../store/auth.store';
import { useCareHomeStore } from '../../store/care-home.store';

/** Everything behind sign-in: waits for the session, then draws the shell around the page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, profile, hydrate } = useAuthStore();
  const loadHomes = useCareHomeStore((state) => state.loadHomes);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (status === 'loading') void hydrate();
    if (status === 'anonymous') router.replace('/login/');
  }, [status, hydrate, router]);

  useEffect(() => {
    if (status === 'ready' && profile?.accountType === 'user') void loadHomes();
  }, [status, profile?.accountType, loadHomes]);

  if (status !== 'ready' || !profile) {
    return <div className="auth-page" aria-busy="true"><div className="skeleton" style={{ width: 240, height: 26 }} /></div>;
  }
  return (
    <div className="shell">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <div className={`scrim ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <div className={'main' + (pathname === '/overview' ? ' overview-main' : '')}>
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="content" id="main-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
