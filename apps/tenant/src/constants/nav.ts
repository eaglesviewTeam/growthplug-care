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
} from 'lucide-react';
import type { NavSection } from '../interfaces/navigation.interface';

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
    title: 'Insight',
    items: [
      { label: 'Reports & analytics', href: '/reports', icon: BarChart3, module: 'reports', anyOf: ['report:view'] },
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
