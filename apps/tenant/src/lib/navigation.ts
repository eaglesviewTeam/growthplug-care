import { hasPermission, type AuthenticatedProfile, type ModuleKey } from '@growthplug-care/shared-types';
import { NAV_SECTIONS } from '../constants/nav';
import type { NavItem, NavSection, SectionMenuEntry } from '../interfaces/navigation.interface';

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

/** A child of a section in the sidebar: one group of related pages, or a page that has no group. */
export interface SectionChild {
  label: string;
  /** The first page of the group, where the child opens. */
  href: string;
  icon: NavItem['icon'];
  tabs: NavItem[];
}

/**
 * A section's children for the sidebar. Pages sharing a group fold into one child; a page with no group, or the only
 * one in its group, is a child by itself. A section with no groups has no children and stays a plain link.
 */
export function sectionChildren(section: VisibleNavSection): SectionChild[] {
  if (section.expandable) return section.tabs.map((tab) => ({ label: tab.label, href: tab.href as string, icon: tab.icon, tabs: [tab] }));
  if (!section.tabs.some((tab) => tab.group)) return [];
  const children: SectionChild[] = [];
  for (const tab of section.tabs) {
    const members = tab.group ? section.tabs.filter((other) => other.group === tab.group) : [tab];
    if (!children.some((child) => child.tabs.includes(tab))) {
      children.push({ label: members.length > 1 && tab.group ? tab.group : tab.label, href: tab.href as string, icon: tab.icon, tabs: members });
    }
  }
  return children;
}

/** The child whose pages include the open one. */
export function activeChild(children: SectionChild[], pathname: string): SectionChild | undefined {
  return children.find((child) => activeTabHref(child.tabs, pathname));
}

type NavAccess = AuthenticatedProfile['access'];

/** Lines of a section's menu the person may see. A line is shown when the section page it belongs to is, and any extra permission holds. */
export function visibleMenuEntries(section: VisibleNavSection, access: NavAccess | undefined): SectionMenuEntry[] {
  const allowedPaths = new Set(section.tabs.map((tab) => tab.href));
  return (section.menu ?? []).filter((entry) => {
    const gate = entry.gate ?? entry.href;
    if (gate && !allowedPaths.has(gate)) return false;
    return !entry.anyOf || entry.anyOf.some((key) => hasPermission(access, key));
  });
}

/** How closely the open page matches this menu line: the length of the path it matched, or 0 when it does not match. */
function menuEntryMatchLength(entry: SectionMenuEntry, pathname: string): number {
  if (!entry.href) return 0;
  const path = trimmed(pathname);
  const matches = (candidate: string, exact?: boolean) => path === candidate || (!exact && path.startsWith(candidate + '/'));
  const candidates = [{ path: entry.href, exact: entry.exact }, ...(entry.alsoActiveFor ?? []).map((extra) => ({ path: extra, exact: false }))];
  return candidates.reduce((best, candidate) => (matches(candidate.path, candidate.exact) ? Math.max(best, candidate.path.length) : best), 0);
}

/**
 * The one line of a menu that is open. Where several lines claim the page, the most specific path wins, so Evidence
 * management under /compliance/cqc/evidence does not also light up Inspections under /compliance/cqc.
 */
export function openMenuEntry<Entry extends SectionMenuEntry>(entries: Entry[], pathname: string): Entry | undefined {
  let best: Entry | undefined;
  let bestLength = 0;
  for (const entry of entries) {
    const length = menuEntryMatchLength(entry, pathname);
    if (length > bestLength) { best = entry; bestLength = length; }
  }
  return best;
}
