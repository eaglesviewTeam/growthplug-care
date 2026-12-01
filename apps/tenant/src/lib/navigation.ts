import { hasPermission, type AuthenticatedProfile, type ModuleKey } from '@growthplug-care/shared-types';
import { NAV_SECTIONS } from '../constants/nav';
import type { NavItem, NavSection } from '../interfaces/navigation.interface';

export interface VisibleNavSection extends NavSection {
  /** Items this person may open: they become the page tabs. */
  tabs: NavItem[];
}

type NavProfile = Pick<AuthenticatedProfile, 'enabledModules' | 'access'>;

/** Sections and tabs the signed-in person can use. A section with nothing to open is left out. */
export function visibleNavSections(profile: NavProfile): VisibleNavSection[] {
  const enabled = new Set<ModuleKey>(profile.enabledModules);
  return NAV_SECTIONS.map((section) => ({
    ...section,
    tabs: section.items.filter(
      (item) => item.href && enabled.has(item.module) && (!item.anyOf || item.anyOf.some((key) => hasPermission(profile.access, key))),
    ),
  })).filter((section) => section.tabs.length > 0);
}

const trimmed = (path: string) => path.replace(/\/+$/, '') || '/';

/** The tab whose page is open. The longest matching path wins, so "/workforce/me" beats "/workforce". */
export function activeTabHref(tabs: NavItem[], pathname: string): string | undefined {
  const path = trimmed(pathname);
  return tabs
    .map((tab) => tab.href as string)
    .filter((href) => path === href || path.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0];
}

export function findActiveSection(sections: VisibleNavSection[], pathname: string): VisibleNavSection | undefined {
  return sections.find((section) => activeTabHref(section.tabs, pathname));
}
