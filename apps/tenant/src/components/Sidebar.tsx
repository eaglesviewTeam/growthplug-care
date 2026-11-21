'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { hasPermission, type ModuleKey } from '@growthplug-care/shared-types';
import { NAV_SECTIONS } from '../constants/nav';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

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

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
      <div className="brand">
        <div className="logo-mark" aria-hidden="true">G</div>
        <div>{profile.organisationName ?? 'GrowthPlug Care'}<small>Every Operation. Every Standard. Every Day.</small></div>
      </div>
      <nav className="nav">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => enabled.has(item.module) && (!item.anyOf || item.anyOf.some((key) => hasPermission(profile.access, key))));
          if (!items.length) return null;
          return (
            <div key={section.title}>
              <h6>{section.title}</h6>
              {items.map((item) => {
                const Icon = item.icon;
                if (!item.href) {
                  return <span key={item.label} className="planned" aria-disabled="true"><Icon size={19} />{item.label}<span className="tag">Soon</span></span>;
                }
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link key={item.label} href={`${item.href}/`} className={active ? 'on' : undefined} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
                    <Icon size={19} />{item.label}
                    {item.href === '/notifications' && unread > 0 ? <span className="count" aria-label={`${unread} unread`}>{unread}</span> : null}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="sidebar-foot">The menu follows each person&rsquo;s permissions and subscribed modules.</div>
    </aside>
  );
}
