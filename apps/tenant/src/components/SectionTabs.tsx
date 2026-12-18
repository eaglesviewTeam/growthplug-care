'use client';

import Link from 'next/link';
import { hasPermission } from '@growthplug-care/shared-types';
import { usePathname } from 'next/navigation';
import { activeChild, activeTabHref, findActiveSection, openMenuEntry, sectionChildren, visibleMenuEntries, visibleNavSections } from '../lib/navigation';
import { useAuthStore } from '../store/auth.store';

/**
 * The tabs across the top of the page, for a plain section such as Home. In a section with a menu, they are the pages of
 * the open menu line, for example the CQC pages under CQC Compliance. A section with sidebar children has none, since
 * its pages are listed in the sidebar. Hidden when there is only one page to show.
 */
export function SectionTabs() {
  const pathname = usePathname();
  const profile = useAuthStore((state) => state.profile);
  if (!profile) return null;
  const section = findActiveSection(visibleNavSections(profile), pathname);
  if (!section) return null;

  if (section.menu) {
    const openLine = openMenuEntry(visibleMenuEntries(section, profile.access), pathname);
    if (!openLine?.children) return null;
    const visibleTabs = openLine.children.filter((tab) => !tab.anyOf || tab.anyOf.some((key) => hasPermission(profile.access, key)));
    const openTab = openMenuEntry(visibleTabs, pathname);
    return (
      <nav className="section-tabs" aria-label={openLine.label + ' pages'}>
        {visibleTabs.map((tab) => {
          const open = tab === openTab;
          return tab.href ? (
            <Link key={tab.label} href={tab.href + '/'} className={open ? 'on' : undefined} aria-current={open ? 'page' : undefined}>{tab.label}</Link>
          ) : (
            <span key={tab.label} className="tab-planned" aria-disabled="true">{tab.label}<span className="tag">Soon</span></span>
          );
        })}
      </nav>
    );
  }

  // A section with sidebar children lists its pages there, so it has no tab row, unless its groups show their pages as tabs.
  const groups = sectionChildren(section);
  if (groups.length && !section.groupTabs) return null;
  const tabs = section.groupTabs ? (activeChild(groups, pathname)?.tabs ?? []) : section.tabs;
  if (tabs.length < 2) return null;
  const current = activeTabHref(tabs, pathname);
  return (
    <nav className="section-tabs" aria-label={section.title + ' pages'}>
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href + '/'} className={tab.href === current ? 'on' : undefined} aria-current={tab.href === current ? 'page' : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
