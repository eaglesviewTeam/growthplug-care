import {
  Activity,
  AlertTriangle,
  Bell,
  Brain,
  CheckSquare,
  ClipboardCheck,
  FileText,
  Home,
  LifeBuoy,
  MessageSquare,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Target,
  BarChart3,
  GraduationCap,
  Users,
  HeartPulse,
  Building2,
  Wrench,
  Droplets,
  UtensilsCrossed,
  ShoppingCart,
  Siren,
  Truck,
  Landmark,
  Lightbulb,
} from 'lucide-react';
import type { NavSection } from '../interfaces/navigation.interface';

/** Sidebar display names that differ from the item label, keyed by href (or label for roadmap items). */
export const NAV_LABEL_OVERRIDES: Record<string, string> = {
  '/overview': 'Dashboard',
  '/administration': 'Settings',
  'Help & guidance': 'Help & Support',
};

/**
 * The product map from the specification. Built modules link to a page; the rest
 * show as "Soon" so people see what is coming without meeting dead ends.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Home',
    items: [
      { label: 'Overview', href: '/overview', icon: Home, module: 'home', anyOf: ['dashboard:view'] },
      { label: 'My tasks', href: '/my-tasks', icon: CheckSquare, module: 'home', anyOf: ['task:view'] },
      { label: 'Notifications', href: '/notifications', icon: Bell, module: 'home' },
    ],
  },
  {
    title: 'Governance',
    items: [
      { label: 'Compliance', href: '/compliance', icon: ShieldCheck, module: 'governance', anyOf: ['compliance:view', 'compliance:submit'] },
      { label: 'Audits & inspections', href: '/audits', icon: ClipboardCheck, module: 'governance', anyOf: ['audit:view'] },
      { label: 'Incidents & events', href: '/incidents', icon: AlertTriangle, module: 'governance', anyOf: ['incident:view', 'incident:create'] },
      { label: 'Safeguarding', href: '/safeguarding', icon: ShieldAlert, module: 'governance', anyOf: ['safeguarding:view', 'safeguarding:create'] },
      { label: 'Corrective actions', href: '/actions', icon: Target, module: 'governance', anyOf: ['correctiveAction:view', 'correctiveAction:submit'] },
      { label: 'Risk management', href: '/risks', icon: Activity, module: 'governance', anyOf: ['risk:view'] },
      { label: 'Complaints & feedback', href: '/complaints', icon: MessageSquare, module: 'governance', anyOf: ['complaint:view', 'complaint:create'] },
      { label: 'Policies & documents', href: '/documents', icon: FileText, module: 'governance', anyOf: ['document:view'] },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Workforce & training', href: '/workforce', icon: GraduationCap, module: 'people', anyOf: ['workforce:view'] },
      { label: 'My training', href: '/workforce/me', icon: GraduationCap, module: 'people' },
    ],
  },
  {
    title: 'Residents',
    items: [
      { label: 'Residents', href: '/residents', icon: Users, module: 'residents', anyOf: ['resident:view'] },
      { label: 'Care & clinical', href: '/care', icon: HeartPulse, module: 'residents', anyOf: ['clinical:view', 'clinical:create'] },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Assets & premises', href: '/assets', icon: Building2, module: 'operations', anyOf: ['asset:view'] },
      { label: 'Maintenance', href: '/maintenance', icon: Wrench, module: 'operations', anyOf: ['maintenance:view', 'maintenance:create'] },
      { label: 'Housekeeping & IPC', href: '/housekeeping', icon: Droplets, module: 'operations', anyOf: ['housekeeping:view', 'housekeeping:create'] },
      { label: 'Catering', href: '/catering', icon: UtensilsCrossed, module: 'operations', anyOf: ['catering:view'] },
      { label: 'Procurement', href: '/procurement', icon: ShoppingCart, module: 'operations', anyOf: ['procurement:view', 'procurement:create'] },
      { label: 'Business continuity', href: '/continuity', icon: Siren, module: 'operations', anyOf: ['continuity:view'] },
      { label: 'Transport', href: '/transport', icon: Truck, module: 'operations', anyOf: ['transport:view', 'transport:create'] },
    ],
  },
  {
    title: 'Business',
    items: [{ label: 'Finance & IT', href: '/business', icon: Landmark, module: 'business', anyOf: ['business:view'] }],
  },
  {
    title: 'Insight',
    items: [
      { label: 'Reports & analytics', href: '/reports', icon: BarChart3, module: 'reports', anyOf: ['report:view'] },
      { label: 'Insights & intelligence', href: '/insights', icon: Lightbulb, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Regulatory updates', href: '/intelligence/regulatory', icon: ShieldCheck, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Improvement plans', href: '/intelligence/plans', icon: Target, module: 'ai', anyOf: ['insight:view'] },
      { label: 'Management reports', href: '/intelligence/reports', icon: FileText, module: 'ai', anyOf: ['insight:view'] },
      { label: 'AI compliance assistant', href: '/assistant', icon: Brain, module: 'ai', anyOf: ['assistant:view'] },
    ],
  },
  {
    title: 'Setup',
    items: [
      { label: 'Administration', href: '/administration', icon: Settings, module: 'administration', anyOf: ['organisation:view', 'careHome:view', 'user:view', 'role:view', 'department:view'] },
      { label: 'Help & guidance', icon: LifeBuoy, module: 'home' },
    ],
  },
];
