'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hasPermission } from '@growthplug-care/shared-types';
import { ROTA_TABS } from '../../constants/rota';
import { useAuthStore } from '../../store/auth.store';

export function RotaTabs() {
  const path = usePathname() ?? '';
  const access = useAuthStore((state) => state.profile?.access);
  const tabs = ROTA_TABS.filter((tab) => hasPermission(access, tab.permission));
  if (tabs.length < 2) return null;
  const active = [...tabs].sort((a, b) => b.href.length - a.href.length).find((tab) => path.startsWith(tab.href.replace(/\/$/, '')));
  return (
    <nav className="tabs" aria-label="Rota and timesheets">
      {tabs.map((tab) => <Link key={tab.href} href={tab.href} className={tab === active ? 'on' : undefined} aria-current={tab === active ? 'page' : undefined}>{tab.label}</Link>)}
    </nav>
  );
}
