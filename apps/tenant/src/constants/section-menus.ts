import {
  Activity,
  AlertTriangle,
  CircleCheck,
  Home,
  Settings,
  ShieldCheck,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderOpen,
  LayoutGrid,
  Library,
  ListChecks,
  MessageSquare,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import type { SectionMenuEntry } from '../interfaces/navigation.interface';

/**
 * The Compliance menu in the sidebar, in three groups: general compliance, CQC compliance, and administration. The
 * Approvals queue is shared by the Register and CQC, so there is no second approval system.
 */
export const COMPLIANCE_MENU: SectionMenuEntry[] = [
  { group: 'General Compliance', groupIcon: Home, label: 'Compliance Overview', icon: LayoutGrid, href: '/compliance/overview', gate: '/compliance' },
  { group: 'General Compliance', groupIcon: Home, label: 'Compliance Register', icon: ClipboardList, href: '/compliance', exact: true, alsoActiveFor: ['/compliance/detail', '/compliance/new', '/compliance/edit'], gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'CQC Overview', icon: LayoutGrid, href: '/compliance/cqc', exact: true, gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'Assessments', icon: ClipboardCheck, href: '/compliance/cqc/assessments', gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'Quality Statements & KLOEs', icon: Library, href: '/compliance/cqc/framework', gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'Regulatory Requirements', icon: Scale, href: '/compliance/cqc/regulations', gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'Evidence Management', icon: FolderOpen, href: '/compliance/cqc/evidence', gate: '/compliance' },
  { group: 'CQC Compliance', groupIcon: ShieldCheck, label: 'Improvement Actions', icon: ListChecks, href: '/compliance/cqc/actions', gate: '/compliance' },
  { group: 'Administration', groupIcon: Settings, label: 'Rating Engine Configuration', icon: SlidersHorizontal, href: '/compliance/cqc/engine', gate: '/compliance', anyOf: ['compliance:configure'] },
  { group: 'Administration', groupIcon: Settings, label: 'Approvals', icon: CircleCheck, href: '/compliance/approvals', gate: '/compliance', anyOf: ['compliance:approve'] },
];

/** The other governance areas, one line each. */
export const GOVERNANCE_MENU: SectionMenuEntry[] = [
  { label: 'Audits & inspections', icon: ClipboardCheck, href: '/audits' },
  { label: 'Incidents & events', icon: AlertTriangle, href: '/incidents' },
  { label: 'Safeguarding', icon: ShieldAlert, href: '/safeguarding' },
  { label: 'Corrective actions', icon: Target, href: '/actions' },
  { label: 'Risk management', icon: Activity, href: '/risks' },
  { label: 'Complaints & feedback', icon: MessageSquare, href: '/complaints' },
  { label: 'Policies & documents', icon: FileText, href: '/documents' },
];
