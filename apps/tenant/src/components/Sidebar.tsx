'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { hasPermission, type ModuleKey } from '@growthplug-care/shared-types';
import type { NavItem } from '../interfaces/navigation.interface';
import { NAV_SECTIONS } from '../constants/nav';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { useEffect, useState } from 'react';

const UNREAD_POLL_MS = 60_000;
const PRIMARY_HREFS = ['/overview', '/audits', '/compliance', '/reports', '/administration'];
const PRIMARY_LABELS: Record<string, string> = {
  '/overview': 'Dashboard',
  '/audits': 'Reviews',
  '/compliance': 'Compliance',
  '/reports': 'Reports',
  '/administration': 'Settings',
};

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
  const primaryItems = PRIMARY_HREFS
    .map((href) => permittedItems.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item));
  const helpItem = permittedItems.find((item) => !item.href && item.label === 'Help & guidance');
  const primary = [
    { title: 'Home', items: primaryItems.filter((item) => item.href === '/overview') },
    { title: 'Governance', items: primaryItems.filter((item) => item.href === '/audits' || item.href === '/compliance') },
    { title: 'Insight', items: primaryItems.filter((item) => item.href === '/reports') },
    { title: 'Setup', items: [...primaryItems.filter((item) => item.href === '/administration'), ...(helpItem ? [helpItem] : [])] },
  ].filter((section) => section.items.length > 0);
  const primarySet = new Set([...PRIMARY_HREFS, ...(helpItem ? [helpItem.label] : [])]);
  const extraSections = NAV_SECTIONS.map((section) => ({
    title: section.title,
    items: section.items.filter((item) => permittedItems.includes(item) && !primarySet.has(item.href ?? item.label)),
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
        <span className="logo-mark" aria-hidden="true">
          <svg viewBox="0 0 52 52" focusable="false">
            <path fill="currentColor" d="M26 44 8.7 28.2C-3 17.5 4.2 4.8 15.4 6.3 20 6.9 23 10.1 26 13.7c3-3.6 6-6.8 10.6-7.4 11.2-1.5 18.4 11.2 6.7 21.9L26 44Z" />
            <path fill="#fff" d="m13 25 13-11 13 11v15H13z" />
            <path fill="#10203e" d="M22 29h8v11h-8zM26 17l-9 8h18z" />
          </svg>
        </span>
        <span className="brand-title">GrowthPlug Care<small>Key Operations Every Standard, Every Day.</small></span>
      </Link>
      <nav className="nav" aria-label="Main menu">
        {primary.map((section) => (
          <div className="nav-section" key={section.title}>
            <h6>{section.title}</h6>
            {section.items.map((item) => renderItem(item, item.href ? PRIMARY_LABELS[item.href] ?? item.label : 'Help & Support'))}
          </div>
        ))}
        {extraSections.length ? (
          <details className="nav-more">
            <summary>More modules <ChevronDown aria-hidden="true" size={15} /></summary>
            <div className="nav-extra">
              {extraSections.map((section) => (
                <div className="nav-section" key={section.title}>
                  <h6>{section.title}</h6>
                  {section.items.map((item) => renderItem(item))}
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </nav>
      <aside className="sidebar-promo">
        <span className="promo-rocket" aria-hidden="true">🚀</span>
        <strong>Stay on track!</strong>
        <p>Keep up with your care requirements.</p>
        <Link href="/reports/">Learn more <ArrowRight aria-hidden="true" size={14} /></Link>
      </aside>
      <div className="sidebar-foot"><strong>GrowthPlug Care</strong><span>v1.0.0</span></div>
    </aside>
  );
}
