'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, Home, PanelLeft, Sparkles } from 'lucide-react';
import { BrandLogo, ThemeButton } from '@growthplug-care/shared-ui';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { useCareHomeStore } from '../store/care-home.store';
import { CareHomeSwitcher } from './CareHomeSwitcher';
import { GlobalSearch } from './GlobalSearch';
import { PersonAvatar } from './PersonAvatar';

function useDismissOnOutsideClick(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && close();
    const key = (event: KeyboardEvent) => event.key === 'Escape' && close();
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', key);
    };
  }, [open, close]);
  return ref;
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const pathname = usePathname().replace(/\/+$/, '') || '/';
  const { profile, signOut } = useAuthStore();
  const { homes, careHomeId } = useCareHomeStore();
  const [userOpen, setUserOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [unreadNews, setUnreadNews] = useState(0);
  const userRef = useDismissOnOutsideClick(userOpen, () => setUserOpen(false));

  useEffect(() => {
    let active = true;
    const refresh = () => services.notifications.unreadCount(careHomeId || undefined).then((result) => {
      if (active) setUnread(result.count);
    }).catch(() => undefined);
    void refresh();
    const timer = setInterval(refresh, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname, careHomeId]);

  // Platform announcements the person has not read yet; opening What's new clears the dot.
  useEffect(() => {
    if (pathname === '/whats-new') { setUnreadNews(0); return; }
    let active = true;
    services.platformContent.whatsNew().then((result) => { if (active) setUnreadNews(result.unreadCount); }).catch(() => undefined);
    return () => { active = false; };
  }, [pathname]);

  async function leave() {
    await signOut();
    router.replace('/login/');
  }

  return (
    <header className="topbar">
      <button type="button" className="btn burger" onClick={onMenu} aria-label="Open the sidebar" title="Open the sidebar"><PanelLeft size={20} /></button>
      <Link href="/overview/" className="topbar-logo" aria-label="GrowthPlug Care home"><BrandLogo variant="symbol" width={36} /></Link>
      {pathname === '/notifications' ? (
        <div className="page-breadcrumb" aria-label="Breadcrumb">
          <Link href="/overview/" aria-label="Overview"><Home aria-hidden="true" size={18} /></Link>
          <span aria-hidden="true">›</span>
          <strong aria-current="page">Notifications</strong>
        </div>
      ) : homes.length > 1 ? (
        <CareHomeSwitcher />
      ) : homes.length === 1 ? (
        <strong>{homes[0].name}</strong>
      ) : null}
      {pathname === '/overview' ? <span className="connection-state"><span aria-hidden="true" />Connected</span> : null}
      <GlobalSearch />
      <span className="grow" />
      <ThemeButton />
      <Link href="/whats-new/" className="notification-link" aria-label={'What’s new' + (unreadNews ? ', ' + unreadNews + ' new' : '')} title="What’s new">
        <Sparkles aria-hidden="true" size={20} />
        {unreadNews > 0 ? <span className="notification-badge">{unreadNews > 99 ? '99+' : unreadNews}</span> : null}
      </Link>
      <Link href="/notifications/" className="notification-link" aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')}>
        <Bell aria-hidden="true" size={20} />
        {unread > 0 ? <span className="notification-badge">{unread > 99 ? '99+' : unread}</span> : null}
      </Link>
      <div className="menu user-menu" ref={userRef}>
        <button type="button" className="user-button" aria-haspopup="menu" aria-expanded={userOpen} aria-label="Your account" onClick={() => setUserOpen((value) => !value)}>
          <PersonAvatar userId={profile?.id} name={profile?.displayName ?? ''} size={40} />
          <span className="user-name">{profile?.displayName}</span>
          <ChevronDown aria-hidden="true" size={16} />
        </button>
        {userOpen ? (
          <div className="dropdown" role="menu">
            <div style={{ padding: '.6rem .8rem' }}><strong>{profile?.displayName}</strong><div className="muted small-text">{profile?.jobTitle ?? profile?.email}</div></div>
            <Link role="menuitem" href="/profile/" onClick={() => setUserOpen(false)}>My profile and security</Link>
            <button type="button" role="menuitem" onClick={leave}>Sign out</button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
