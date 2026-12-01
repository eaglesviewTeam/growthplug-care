'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BrandLogo, initialsOf } from '@growthplug-care/shared-ui';
import { NAV_HELP_ITEM } from '../constants/nav';
import { findActiveSection, visibleNavSections } from '../lib/navigation';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

const UNREAD_POLL_MS = 60_000;

/** The main sections only. Each section's pages are the tabs across the top of the page (see SectionTabs). */
export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  const profile = useAuthStore((state) => state.profile);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => services.notifications.unreadCount().then((result) => active && setUnread(result.count)).catch(() => undefined);
    void load();
    const timer = setInterval(load, UNREAD_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname]);

  if (!profile) return null;
  const sections = visibleNavSections(profile);
  const activeSection = findActiveSection(sections, pathname);
  const HelpIcon = NAV_HELP_ITEM.icon;

  return (
    <aside className={'sidebar ' + (open ? 'open' : '')} aria-label="Main navigation">
      <Link href="/overview/" className="brand" onClick={onNavigate}>
        <BrandLogo tone="white" width={172} />
      </Link>
      <nav className="nav" aria-label="Main menu">
        {sections.map((section) => {
          const Icon = section.icon;
          const active = section === activeSection;
          return (
            <Link key={section.title} href={section.tabs[0].href + '/'} className={active ? 'on' : undefined} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
              <Icon size={21} />
              {section.title}
              {section.title === 'Home' && unread > 0 ? <span className="count" aria-label={unread + ' unread'}>{unread}</span> : null}
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <span className="planned" aria-disabled="true"><HelpIcon size={21} />{NAV_HELP_ITEM.label}<span className="tag">Soon</span></span>
        <div className="sidebar-user">
          <span className="sidebar-avatar" aria-hidden="true">{initialsOf(profile.displayName)}</span>
          <span className="sidebar-user-text">
            <strong>{profile.displayName}</strong>
            <small>{profile.jobTitle ?? profile.organisationName ?? 'GrowthPlug Care'}</small>
          </span>
        </div>
        <div className="sidebar-foot"><span>GrowthPlug Care</span><span>v1.0.0</span></div>
      </div>
    </aside>
  );
}
