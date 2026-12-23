import { Headset, FolderOpen, Activity, AlertTriangle, Bell, Brain, CheckSquare, ClipboardCheck, FileText, Home, LifeBuoy, MessageSquare, Settings, ShieldAlert, ShieldCheck, Target, BarChart3, GraduationCap, Users, HeartPulse, Building2, Wrench, Droplets, UtensilsCrossed, ShoppingCart, Siren, Truck, Landmark, Lightbulb, CalendarDays } from 'lucide-react';
import type { NavItem, NavSection } from '../interfaces/navigation.interface';
import { ADMINISTRATION_TABS } from './administration';
import { CARE_PAGES } from './care-pages';
import { PEOPLE_MENU } from './people-menu';
import { ROTA_PAGES } from './rota';
import { COMPLIANCE_MENU } from './section-menus';

const CARE_PAGE_ICONS: Record<string, NavItem['icon']> = { 'Care overview': HeartPulse, 'My residents': ClipboardCheck, Handover: MessageSquare, Approvals: CheckSquare, 'Care plans': FileText, 'Daily record': ClipboardCheck, Assignments: Users, Forms: FileText };

/** Pinned to the bottom of the sidebar for everyone; the guide itself decides which parts a person sees. */
export const NAV_HELP_ITEM: NavItem = { label: 'Product Guide', href: '/guides', icon: LifeBuoy, module: 'home' };

/** Links and documents the platform keeps up to date for everyone, such as guidance that changes often. */
export const NAV_SUPPORT_ITEM: NavItem = { label: 'Support', href: '/support', icon: Headset, module: 'home' };

/**
 * The product map. The sidebar lists only these sections; each section's items are the tabs across the top
 * of its pages, so a section can hold as many as it needs. Labels are short because they are tabs.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Home',
    icon: Home,
    items: [
      { label: 'Dashboard', href: '/overview', icon: Home, module: 'home', anyOf: ['dashboard:view'] },
      { label: 'Notifications', href: '/notifications', icon: Bell, module: 'home' },
    ],
  },
  {
    title: 'Compliance',
    icon: ShieldCheck,
    menu: COMPLIANCE_MENU,
    // Each menu line shows when the page it is gated on is here; detail pages are matched by these paths too.
    items: [
      { label: 'Compliance', href: '/compliance', icon: ShieldCheck, module: 'governance', anyOf: ['compliance:view', 'compliance:submit'] },
      { label: 'Audits', href: '/audits', icon: ClipboardCheck, module: 'governance', anyOf: ['audit:view'] },
      { label: 'Complaints', href: '/complaints', icon: MessageSquare, module: 'governance', anyOf: ['complaint:view', 'complaint:create'] },
      { label: 'Incidents', href: '/incidents', icon: AlertTriangle, module: 'governance', anyOf: ['incident:view', 'incident:create'] },
      { label: 'Safeguarding', href: '/safeguarding', icon: ShieldAlert, module: 'governance', anyOf: ['safeguarding:view', 'safeguarding:create'] },
      { label: 'Actions', href: '/actions', icon: Target, module: 'governance', anyOf: ['correctiveAction:view', 'correctiveAction:submit'] },
      { label: 'Tasks', href: '/my-tasks', icon: CheckSquare, module: 'home', anyOf: ['task:view'] },
      { label: 'Risks', href: '/risks', icon: Activity, module: 'governance', anyOf: ['risk:view'] },
      { label: 'Documents', href: '/documents', icon: FileText, module: 'governance', anyOf: ['document:view'] },
    ],
  },
  {
    title: 'People',
    icon: Users,
    menu: PEOPLE_MENU,
    items: [
      { label: 'Residents', href: '/residents', icon: Users, module: 'residents', anyOf: ['resident:view'] },
      ...CARE_PAGES.map((page) => ({ label: page.label, href: page.href.replace(/\/$/, ''), icon: CARE_PAGE_ICONS[page.label] ?? HeartPulse, module: 'residents' as const, anyOf: [page.permission] })),
      ...ROTA_PAGES.map((page) => ({ label: page.label, href: page.href.replace(/\/$/, ''), icon: CalendarDays, module: 'people' as const, anyOf: [page.permission] })),
      { label: 'Workforce', href: '/workforce', icon: GraduationCap, module: 'people', anyOf: ['workforce:view'] },
      { label: 'My training', href: '/workforce/me', icon: GraduationCap, module: 'people' },
    ],
  },
  {
    title: 'Operations',
    icon: Building2,
    items: [
      { label: 'Assets', group: 'Premises', href: '/assets', icon: Building2, module: 'operations', anyOf: ['asset:view'] },
      { label: 'Maintenance', group: 'Premises', href: '/maintenance', icon: Wrench, module: 'operations', anyOf: ['maintenance:view', 'maintenance:create'] },
      { label: 'Housekeeping', group: 'Premises', href: '/housekeeping', icon: Droplets, module: 'operations', anyOf: ['housekeeping:view', 'housekeeping:create'] },
      { label: 'Catering', group: 'Daily services', href: '/catering', icon: UtensilsCrossed, module: 'operations', anyOf: ['catering:view'] },
      { label: 'Procurement', group: 'Daily services', href: '/procurement', icon: ShoppingCart, module: 'operations', anyOf: ['procurement:view', 'procurement:create'] },
      { label: 'Continuity', group: 'Business & resilience', href: '/continuity', icon: Siren, module: 'operations', anyOf: ['continuity:view'] },
      { label: 'Transport', group: 'Daily services', href: '/transport', icon: Truck, module: 'operations', anyOf: ['transport:view', 'transport:create'] },
      { label: 'Finance & IT', group: 'Business & resilience', href: '/business', icon: Landmark, module: 'business', anyOf: ['business:view'] },
    ],
  },
  {
    title: 'Insight',
    icon: BarChart3,
    groupTabs: true,
    items: [
      { label: 'Insights', href: '/insights', icon: Lightbulb, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Reports', group: 'Reports', href: '/reports', icon: BarChart3, module: 'reports', anyOf: ['report:view'] },
      { label: 'Management reports', group: 'Reports', href: '/intelligence/reports', icon: FileText, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Overview', group: 'Evidence & plans', href: '/intelligence', icon: Lightbulb, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Evidence suggestions', group: 'Evidence & plans', href: '/intelligence/evidence', icon: FolderOpen, module: 'ai', anyOf: ['evidence:edit'] },
      { label: 'Regulatory updates', group: 'Evidence & plans', href: '/intelligence/regulatory', icon: ShieldCheck, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Improvement plans', group: 'Evidence & plans', href: '/intelligence/plans', icon: Target, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Assistant', href: '/assistant', icon: Brain, module: 'ai', anyOf: ['assistant:view'] },
    ],
  },
  {
    title: 'Settings',
    icon: Settings,
    groupTabs: true,
    items: ADMINISTRATION_TABS.map((tab) => ({ label: tab.label, group: tab.group, href: tab.href, icon: tab.icon, module: 'administration' as const, anyOf: tab.anyOf })),
  },
];
