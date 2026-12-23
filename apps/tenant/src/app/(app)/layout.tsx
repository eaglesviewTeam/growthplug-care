'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TextAreaAssistContext } from '@growthplug-care/shared-ui';
import { AutomaticTextAreaAssist } from '../../components/AutomaticTextAreaAssist';
import { SectionTabs } from '../../components/SectionTabs';
import { Sidebar } from '../../components/Sidebar';
import { Topbar } from '../../components/Topbar';
import { useAuthStore } from '../../store/auth.store';
import { SIDEBAR_COLLAPSED_STORAGE_KEY } from '../../constants/storage';
import { useCareHomeStore } from '../../store/care-home.store';

/** Every writing box in the app gets the "Draft with AI" bar through this. */
const renderTextAreaAssist = (props: { label: string; value: string; onChange: (value: string) => void; fieldId: string }) => <AutomaticTextAreaAssist {...props} />;

/** Matches the phone breakpoint in shell.css: above it the sidebar collapses, at or below it it is a drawer. */
const isDesktop = () => window.matchMedia('(min-width: 901px)').matches;

/** Everything behind sign-in: waits for the session, then draws the shell around the page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, profile, hydrate } = useAuthStore();
  const loadHomes = useCareHomeStore((state) => state.loadHomes);
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // The choice is remembered, so the sidebar comes back the way the person left it.
  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1'); } catch { /* the choice just won't persist */ }
  }, []);
  const setSidebarCollapsed = (next: boolean) => {
    setCollapsed(next);
    try { window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? '1' : '0'); } catch { /* the choice just won't persist */ }
  };
  /** The same two buttons collapse the sidebar on a computer and open or close the drawer on a phone. */
  const closeSidebar = () => (isDesktop() ? setSidebarCollapsed(true) : setMenuOpen(false));
  const openSidebar = () => (isDesktop() ? setSidebarCollapsed(false) : setMenuOpen(true));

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
    <TextAreaAssistContext.Provider value={renderTextAreaAssist}>
    <div className={'shell' + (collapsed ? ' collapsed' : '')}>
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} onClose={closeSidebar} />
      <div className={`scrim ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <div className="main">
        <Topbar onMenu={openSidebar} />
        <SectionTabs />
        <main className="content" id="main-content" tabIndex={-1} key={careHomeId || 'all'}>{children}</main>
      </div>
    </div>
    </TextAreaAssistContext.Provider>
  );
}
