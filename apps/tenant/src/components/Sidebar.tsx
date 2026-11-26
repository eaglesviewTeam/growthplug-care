'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hasPermission, type ModuleKey } from '@growthplug-care/shared-types';
import type { NavItem } from '../interfaces/navigation.interface';
import { LogoMark } from './LogoMark';
import { NAV_LABEL_OVERRIDES, NAV_SECTIONS } from '../constants/nav';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { useEffect, useState } from 'react';

const UNREAD_POLL_MS = 60_000;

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
  const enabled = new Set<ModuleKey>(profile.enabledModules);
  const permittedItems = NAV_SECTIONS.flatMap((section) => section.items).filter((item) =>
    enabled.has(item.module) && (!item.anyOf || item.anyOf.some((key) => hasPermission(profile.access, key))),
  );
  const sections = NAV_SECTIONS.map((section) => ({
    title: section.title,
    items: section.items.filter((item) => permittedItems.includes(item)),
  })).filter((section) => section.items.length > 0);

  function renderItem(item: NavItem, label = item.label) {
    const Icon = item.icon;
    if (!item.href) {
      return <span key={item.label} className="planned" aria-disabled="true"><Icon size={19} />{label}<span className="tag">Soon</span></span>;
    }
    const active = pathname === item.href || pathname.startsWith(item.href + '/');
    return (
      <Link key={item.href} href={item.href + '/'} className={active ? 'on' : undefined} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
        <Icon size={19} />{label}
        {item.href === '/notifications' && unread > 0 ? <span className="count" aria-label={unread + ' unread'}>{unread}</span> : null}
      </Link>
    );
  }

  return (
    <aside className={'sidebar ' + (open ? 'open' : '')} aria-label="Main navigation">
      <Link href="/overview/" className="brand" onClick={onNavigate}>
        <LogoMark />
        <span className="brand-title">GrowthPlug Care<small>Key Operations Every Standard, Every Day.</small></span>
      </Link>
      <nav className="nav" aria-label="Main menu">
        {sections.map((section) => (
          <div className="nav-section" key={section.title}>
            <h6>{section.title}</h6>
            {section.items.map((item) => renderItem(item, NAV_LABEL_OVERRIDES[item.href ?? item.label] ?? item.label))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot"><strong>GrowthPlug Care</strong><span>v1.0.0</span></div>
    </aside>
  );
}
