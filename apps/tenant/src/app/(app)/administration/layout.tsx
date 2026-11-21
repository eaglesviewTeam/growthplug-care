'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { hasPermission } from '@growthplug-care/shared-types';
import { PageHeader } from '@growthplug-care/shared-ui';
import { ADMINISTRATION_TABS } from '../../../constants/administration';
import { useAuthStore } from '../../../store/auth.store';

export default function AdministrationLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const access = useAuthStore((state) => state.profile?.access);
  const tabs = ADMINISTRATION_TABS.filter((tab) => tab.anyOf.some((key) => hasPermission(access, key)));

  useEffect(() => {
    if (pathname.replace(/\/$/, '') === '/administration' && tabs[0]) router.replace(`${tabs[0].href}/`);
  }, [pathname, tabs, router]);

  return (
    <>
      <PageHeader title="Administration" subtitle="Set up your organisation, homes and the people who use GrowthPlug Care." />
      <nav className="tabs" aria-label="Administration sections">
        {tabs.map((tab) => (
          <Link key={tab.href} href={`${tab.href}/`} className={pathname.startsWith(tab.href) ? 'on' : undefined} aria-current={pathname.startsWith(tab.href) ? 'page' : undefined}>{tab.label}</Link>
        ))}
      </nav>
      {children}
    </>
  );
}
