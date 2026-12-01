'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { activeTabHref, findActiveSection, visibleNavSections } from '../lib/navigation';
import { useAuthStore } from '../store/auth.store';

/** The pages of the open section as tabs across the top of the page. Hidden when the section has a single page. */
export function SectionTabs() {
  const pathname = usePathname();
  const profile = useAuthStore((state) => state.profile);
  if (!profile) return null;
  const section = findActiveSection(visibleNavSections(profile), pathname);
  if (!section || section.tabs.length < 2) return null;
  const current = activeTabHref(section.tabs, pathname);
  return (
    <nav className="section-tabs" aria-label={section.title + ' pages'}>
      {section.tabs.map((tab) => (
        <Link key={tab.href} href={tab.href + '/'} className={tab.href === current ? 'on' : undefined} aria-current={tab.href === current ? 'page' : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
