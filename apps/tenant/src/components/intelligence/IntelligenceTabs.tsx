'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { INTELLIGENCE_TABS } from '../../constants/intelligence';
import { usePermission } from '../../lib/usePermission';

function Tab({ href, label, permission, active }: { href: string; label: string; permission: Parameters<typeof usePermission>[0]; active: boolean }) {
  const allowed = usePermission(permission);
  if (!allowed) return null;
  return <Link href={href} className={`btn${active ? ' primary' : ''}`} aria-current={active ? 'page' : undefined}>{label}</Link>;
}

/** The same row of links across every intelligence page. */
export function IntelligenceTabs() {
  const pathname = usePathname() ?? '';
  return (
    <nav className="row" style={{ gap: '.5rem', flexWrap: 'wrap', marginBottom: '1rem' }} aria-label="Intelligence sections">
      {INTELLIGENCE_TABS.map((tab) => <Tab key={tab.href} {...tab} active={pathname.startsWith(tab.href.replace(/\/$/, ''))} />)}
    </nav>
  );
}
