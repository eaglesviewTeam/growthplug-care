'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CARE_TABS } from '../../constants/care-tabs';
import { useAuthStore } from '../../store/auth.store';
import { hasPermission } from '@growthplug-care/shared-types';

/** Moves between the care and clinical screens the person may use. */
export function CareTabs() {
  const path = usePathname() ?? '';
  const access = useAuthStore((state) => state.profile?.access);
  const tabs = CARE_TABS.filter((tab) => hasPermission(access, tab.permission));
  if (tabs.length < 2) return null;
  const active = [...tabs].sort((a, b) => b.href.length - a.href.length).find((tab) => path.startsWith(tab.href.replace(/\/$/, '')));
  return (
    <nav className="tabs" aria-label="Care and clinical">
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href} className={tab === active ? 'on' : undefined} aria-current={tab === active ? 'page' : undefined}>{tab.label}</Link>
      ))}
    </nav>
  );
}
