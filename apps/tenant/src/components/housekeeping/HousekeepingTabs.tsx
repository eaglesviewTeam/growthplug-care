'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/housekeeping', label: 'Checks' },
  { href: '/housekeeping/schedules', label: 'Schedules' },
  { href: '/housekeeping/outbreaks', label: 'Outbreaks' },
  { href: '/housekeeping/ipc-audits', label: 'IPC audits' },
];

/** The sections of the housekeeping and infection control area. */
export function HousekeepingTabs() {
  const pathname = usePathname().replace(/\/$/, '');
  const current = (href: string) => (href === '/housekeeping' ? pathname === href || pathname === '/housekeeping/checks/detail' : pathname.startsWith(href));
  return (
    <nav className="tabs" aria-label="Housekeeping sections">
      {TABS.map((tab) => (
        <Link key={tab.href} href={`${tab.href}/`} className={current(tab.href) ? 'on' : undefined} aria-current={current(tab.href) ? 'page' : undefined}>{tab.label}</Link>
      ))}
    </nav>
  );
}
