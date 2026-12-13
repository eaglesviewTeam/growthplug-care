'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOrganisationPermission, usePermission } from '../../lib/usePermission';

/** The sections of the workforce area. Everyone sees their own training; the rest follow permissions. */
export function WorkforceTabs() {
  const pathname = usePathname().replace(/\/$/, '');
  const canView = usePermission('workforce:view');
  const canConfigure = useOrganisationPermission('workforce:configure');
  const tabs = [
    ...(canView ? [{ href: '/workforce', label: 'Staff directory' }, { href: '/workforce/checks', label: 'Pre-employment and checks' }, { href: '/workforce/reviews', label: 'Supervisions and appraisals' }, { href: '/workforce/wellbeing', label: 'Absence and wellbeing' }, { href: '/workforce/outstanding', label: 'Compliance due' }] : []),
    ...(canView || canConfigure ? [{ href: '/workforce/courses', label: 'Training courses' }] : []),
  ];
  // My training is a tab under My work, which has its own tab bar.
  if (pathname.startsWith('/workforce/me')) return null;
  const current = (href: string) => (href === '/workforce' ? pathname === href || pathname === '/workforce/detail' : pathname.startsWith(href));
  return (
    <nav className="tabs" aria-label="Workforce sections">
      {tabs.map((tab) => (
        <Link key={tab.href} href={`${tab.href}/`} className={current(tab.href) ? 'on' : undefined} aria-current={current(tab.href) ? 'page' : undefined}>{tab.label}</Link>
      ))}
    </nav>
  );
}
