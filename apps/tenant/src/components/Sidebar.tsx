'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, PanelLeftClose } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrandLogo } from '@growthplug-care/shared-ui';
import { NAV_HELP_ITEM, NAV_SUPPORT_ITEM } from '../constants/nav';
import { activeChild, activeTabHref, findActiveSection, openMenuEntry, sectionChildren, visibleMenuEntries, visibleNavSections, type VisibleNavSection } from '../lib/navigation';
import { SidebarSectionMenu } from './SidebarSectionMenu';
import { services } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { useCareHomeStore } from '../store/care-home.store';
import { PersonAvatar } from './PersonAvatar';

const UNREAD_POLL_MS = 60_000;

/** A plain section opens its first page. */
const firstPageOf = (section: VisibleNavSection) => section.tabs[0].href as string;

/** The main sections only. Each section's pages are the tabs across the top of the page (see SectionTabs). */
export function Sidebar({ open, onNavigate, onClose }: { open: boolean; onNavigate: () => void; onClose: () => void }) {
  const pathname = usePathname();
  const profile = useAuthStore((state) => state.profile);
  const careHomeId = useCareHomeStore((state) => state.careHomeId);
  const [unread, setUnread] = useState(0);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    const load = () => services.notifications.unreadCount(careHomeId || undefined).then((result) => active && setUnread(result.count)).catch(() => undefined);
    void load();
    const timer = setInterval(load, UNREAD_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pathname, careHomeId]);

  const sections = profile ? visibleNavSections(profile) : [];
  const activeSection = findActiveSection(sections, pathname);
  const activeTitle = activeSection?.title;

  // Landing in a section opens its children; closing one by hand sticks until the person moves to another section.
  useEffect(() => {
    if (activeTitle) setOpenSections((current) => new Set(current).add(activeTitle));
  }, [activeTitle]);
  const toggleSection = (title: string) => setOpenSections((current) => {
    const next = new Set(current);
    if (!next.delete(title)) next.add(title);
    return next;
  });

  if (!profile) return null;
  const HelpIcon = NAV_HELP_ITEM.icon;
  const SupportIcon = NAV_SUPPORT_ITEM.icon;

  return (
    <aside className={'sidebar ' + (open ? 'open' : '')} aria-label="Main navigation">
      <div className="sidebar-head">
        <Link href="/overview/" className="brand" onClick={onNavigate}>
          <BrandLogo width={190} />
        </Link>
        <button type="button" className="sidebar-toggle" onClick={onClose} aria-label="Close the sidebar" title="Close the sidebar"><PanelLeftClose size={20} /></button>
      </div>
      <nav className="nav" aria-label="Main menu">
        {sections.map((section) => {
          const Icon = section.icon;
          const active = section === activeSection;
          const children = sectionChildren(section);
          const menuEntries = section.menu ? visibleMenuEntries(section, profile.access) : [];
          if (!children.length && !menuEntries.length) {
            return (
              <Link key={section.title} href={firstPageOf(section) + '/'} className={active ? 'on' : undefined} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
                <Icon size={21} />
                {section.title}
                {section.title === 'Home' && unread > 0 ? <span className="count" aria-label={unread + ' unread'}>{unread}</span> : null}
              </Link>
            );
          }
          const expanded = openSections.has(section.title);
          const current = active
            ? (menuEntries.length ? openMenuEntry(menuEntries, pathname) : activeChild(children, pathname))
            : undefined;
          return (
            <div className="nav-group" key={section.title}>
              <button type="button" className={'nav-parent' + (active ? (expanded && current ? ' current' : ' on') : '')} aria-expanded={expanded} aria-controls={'nav-children-' + section.title} onClick={() => toggleSection(section.title)}>
                <Icon size={21} />
                {section.title}
                <ChevronDown className="nav-chevron" size={16} aria-hidden="true" />
              </button>
              {expanded && menuEntries.length ? <div id={'nav-children-' + section.title}><SidebarSectionMenu entries={menuEntries} pathname={pathname} onNavigate={onNavigate} /></div> : null}
              {expanded && !menuEntries.length ? (
                <div className="nav-children" id={'nav-children-' + section.title}>
                  {children.map((child) => {
                    // A child with several pages is a heading with those pages nested beneath it.
                    if (child.tabs.length > 1 && !section.groupTabs) {
                      const openTab = activeTabHref(child.tabs, pathname);
                      return (
                        <div className="nav-subgroup" key={child.label}>
                          <span className={'nav-subhead' + (child === current ? ' current' : '')}><child.icon size={16} /><span className="nav-label">{child.label}</span></span>
                          <div className="nav-subchildren">
                            {child.tabs.map((tab) => (
                              <Link key={tab.href} href={tab.href + '/'} className={active && tab.href === openTab ? 'on' : undefined} aria-current={active && tab.href === openTab ? 'page' : undefined} onClick={onNavigate}>
                                <tab.icon size={15} /><span className="nav-label">{tab.label}</span>
                              </Link>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <Link key={child.label} href={child.href + '/'} className={child === current ? 'on' : undefined} aria-current={child === current ? 'page' : undefined} onClick={onNavigate}>
                        <child.icon size={16} /><span className="nav-label">{child.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <Link href={`${NAV_SUPPORT_ITEM.href}/`} className={'sidebar-help' + (pathname.startsWith(NAV_SUPPORT_ITEM.href ?? '') ? ' on' : '')} onClick={onNavigate}><SupportIcon size={21} />{NAV_SUPPORT_ITEM.label}</Link>
        <Link href={`${NAV_HELP_ITEM.href}/`} className={'sidebar-help' + (pathname.startsWith(NAV_HELP_ITEM.href ?? '') ? ' on' : '')} onClick={onNavigate}><HelpIcon size={21} />{NAV_HELP_ITEM.label}</Link>
        <div className="sidebar-user">
          <PersonAvatar userId={profile.id} name={profile.displayName} size={38} />
          <span className="sidebar-user-text">
            <strong>{profile.displayName}</strong>
            <small>{profile.jobTitle ?? profile.organisationName ?? 'GrowthPlug Care'}</small>
          </span>
        </div>
        <div className="sidebar-foot"><span>GrowthPlug Care</span><span>v1.0.0</span></div>
      </div>
    </aside>
  );
}
