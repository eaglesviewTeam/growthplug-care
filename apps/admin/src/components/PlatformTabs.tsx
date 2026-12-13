'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PLATFORM_NAVIGATION } from '../constants/navigation';

export function PlatformTabs() {
  const path = usePathname() ?? '';
  return (
    <nav className="section-tabs" aria-label="Platform sections">
      {PLATFORM_NAVIGATION.map((item) => {
        const on = path.startsWith(item.href.replace(/\/$/, ''));
        return <Link key={item.href} href={item.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>{item.label}</Link>;
      })}
    </nav>
  );
}
