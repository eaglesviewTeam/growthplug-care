'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePermission } from '../../lib/usePermission';

/** The sections of the insights area. Benchmarks and the group view need dashboard access, because they compare homes. */
export function InsightTabs() {
  const pathname = usePathname().replace(/\/$/, '');
  const canCompare = usePermission('dashboard:view');
  const tabs = [
    { href: '/insights', label: 'Insights' },
    ...(canCompare ? [{ href: '/insights/benchmarks', label: 'Compare homes' }, { href: '/insights/portfolio', label: 'Group view' }] : []),
  ];
  const current = (href: string) => (href === '/insights' ? pathname === href || pathname === '/insights/detail' : pathname.startsWith(href));
  return (
    <nav className="tabs" aria-label="Insight sections">
      {tabs.map((tab) => (
        <Link key={tab.href} href={`${tab.href}/`} className={current(tab.href) ? 'on' : undefined} aria-current={current(tab.href) ? 'page' : undefined}>{tab.label}</Link>
      ))}
    </nav>
  );
}
