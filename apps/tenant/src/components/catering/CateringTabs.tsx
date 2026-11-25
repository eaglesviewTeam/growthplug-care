'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/catering', label: 'Today’s meals' },
  { href: '/catering/menus', label: 'Menus' },
  { href: '/catering/kitchen-checks', label: 'Kitchen checks' },
];

/** The sections of the catering area. */
export function CateringTabs() {
  const pathname = usePathname().replace(/\/$/, '');
  const current = (href: string) => (href === '/catering' ? pathname === href || pathname.startsWith('/catering/dietary') : pathname.startsWith(href));
  return (
    <nav className="tabs" aria-label="Catering sections">
      {TABS.map((tab) => (
        <Link key={tab.href} href={`${tab.href}/`} className={current(tab.href) ? 'on' : undefined} aria-current={current(tab.href) ? 'page' : undefined}>{tab.label}</Link>
      ))}
    </nav>
  );
}
