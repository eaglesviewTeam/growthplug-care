import { ClipboardCheck, FileText, LayoutGrid, MessageSquare, Search, Zap } from 'lucide-react';
import type { SectionMenuEntry } from '../interfaces/navigation.interface';

/**
 * The Compliance menu: six lines, each opening its own pages as tabs across the top. Every action, whatever raised it,
 * is worked in the Action Center, and all evidence and lessons are kept under Documentation.
 */
export const COMPLIANCE_MENU: SectionMenuEntry[] = [
  {
    label: 'Overview', icon: LayoutGrid, href: '/compliance/overview', alsoActiveFor: ['/compliance/register', '/compliance/detail', '/compliance/new', '/compliance/edit', '/risks'], gate: '/compliance',
    children: [
      { label: 'Overview', href: '/compliance/overview' },
      { label: 'Compliance register', href: '/compliance/register', alsoActiveFor: ['/compliance/detail', '/compliance/new', '/compliance/edit'], anyOf: ['compliance:view', 'compliance:submit'] },
      { label: 'Risk register', href: '/risks', anyOf: ['risk:view'] },
    ],
  },
  {
    label: 'Audits', icon: ClipboardCheck, href: '/audits', gate: '/audits',
    children: [
      { label: 'Audit register', href: '/audits', exact: true, alsoActiveFor: ['/audits/detail'] },
      { label: 'Internal audits', href: '/audits/internal' },
      { label: 'External audits', href: '/audits/external' },
      { label: 'Templates', href: '/audits/templates' },
    ],
  },
  {
    label: 'Inspections', icon: Search, href: '/compliance/cqc', gate: '/compliance',
    children: [
      { label: 'CQC overview', href: '/compliance/cqc', exact: true },
      { label: 'Inspections', href: '/compliance/cqc/assessments' },
      { label: 'Frameworks', href: '/compliance/cqc/framework', alsoActiveFor: ['/compliance/cqc/regulations', '/compliance/cqc/engine'] },
    ],
  },
  {
    label: 'Feedback', icon: MessageSquare, href: '/compliance/feedback', alsoActiveFor: ['/complaints', '/incidents', '/safeguarding'], gate: '/complaints',
    children: [
      { label: 'Compliments', href: '/compliance/feedback', anyOf: ['complaint:view'] },
      { label: 'Complaints', href: '/complaints', anyOf: ['complaint:view', 'complaint:create'] },
      { label: 'Incidents', href: '/incidents', anyOf: ['incident:view', 'incident:create'] },
      { label: 'Safeguarding', href: '/safeguarding', anyOf: ['safeguarding:view', 'safeguarding:create'] },
    ],
  },
  {
    label: 'Action Center', icon: Zap, href: '/actions', alsoActiveFor: ['/my-tasks', '/compliance/approvals'], gate: '/actions',
    children: [
      { label: 'All actions', href: '/actions', exact: true, alsoActiveFor: ['/actions/detail'] },
      { label: 'Inspection actions', href: '/actions/inspection' },
      { label: 'Audit actions', href: '/actions/audit' },
      { label: 'Feedback actions', href: '/actions/feedback' },
      { label: 'Tasks', href: '/my-tasks', anyOf: ['task:view'] },
      { label: 'Approvals', href: '/compliance/approvals', anyOf: ['compliance:approve', 'audit:approve', 'correctiveAction:verify'] },
    ],
  },
  {
    label: 'Documentation', icon: FileText, href: '/documents', alsoActiveFor: ['/compliance/cqc/evidence', '/compliance/lessons'], gate: '/documents',
    children: [
      { label: 'Policies and documents', href: '/documents' },
      { label: 'Evidence management', href: '/compliance/cqc/evidence', anyOf: ['evidence:view'] },
      { label: 'Lessons learned', href: '/compliance/lessons', anyOf: ['correctiveAction:view'] },
    ],
  },
];
