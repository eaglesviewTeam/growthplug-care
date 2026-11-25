import type { ManagementReportKey, PermissionKey } from '@growthplug-care/shared-types';

export type ReportSectionKey = 'compliance' | 'audits' | 'actions' | 'incidents' | 'risks' | 'complaints' | 'policies' | 'workforce' | 'homes' | 'activity';

export interface ManagementReportDefinition {
  key: ManagementReportKey;
  title: string;
  description: string;
  sections: ReportSectionKey[];
  /** The report is offered to anyone who holds at least one of these somewhere. */
  anyOf: PermissionKey[];
}

/** Safeguarding is deliberately in no report: the assistant never sees it, and nor does the writer here. */
export const MANAGEMENT_REPORT_DEFINITIONS: ManagementReportDefinition[] = [
  {
    key: 'monthly-management',
    title: 'Monthly management report',
    description: 'Compliance, audits, actions, incidents, risks, complaints, policies and training in one page.',
    sections: ['compliance', 'audits', 'actions', 'incidents', 'risks', 'complaints', 'policies', 'workforce', 'activity'],
    anyOf: ['dashboard:view'],
  },
  {
    key: 'compliance-summary',
    title: 'Compliance summary',
    description: 'Where compliance stands, audits and policy acknowledgement.',
    sections: ['compliance', 'audits', 'policies'],
    anyOf: ['compliance:view', 'audit:view', 'document:view'],
  },
  {
    key: 'incident-and-risk',
    title: 'Incidents, risks and complaints',
    description: 'What has been reported, what is open and what is late.',
    sections: ['incidents', 'risks', 'complaints', 'actions', 'activity'],
    anyOf: ['incident:view', 'risk:view', 'complaint:view'],
  },
  {
    key: 'workforce-and-training',
    title: 'Workforce and training',
    description: 'Training in date, expiring and missing, and policy acknowledgement.',
    sections: ['workforce', 'policies'],
    anyOf: ['workforce:view', 'document:view'],
  },
  {
    key: 'group-overview',
    title: 'Group overview',
    description: 'How each care home compares, with the main figures for the whole group.',
    sections: ['compliance', 'homes', 'actions', 'incidents', 'risks', 'complaints', 'workforce'],
    anyOf: ['dashboard:view'],
  },
];

export const SECTION_HEADINGS: Record<ReportSectionKey, string> = {
  compliance: 'Compliance',
  audits: 'Audits and inspections',
  actions: 'Corrective actions',
  incidents: 'Incidents',
  risks: 'Risks',
  complaints: 'Complaints',
  policies: 'Policy acknowledgement',
  workforce: 'Workforce and training',
  homes: 'Care homes compared',
  activity: 'What happened in the period',
};

export const SECTION_LINKS: Record<ReportSectionKey, string> = {
  compliance: '/compliance/',
  audits: '/audits/',
  actions: '/actions/',
  incidents: '/incidents/',
  risks: '/risks/',
  complaints: '/complaints/',
  policies: '/documents/acknowledgements/',
  workforce: '/workforce/outstanding/',
  homes: '/overview/group/',
  activity: '/overview/',
};

export const SUMMARY_HEADING = 'Summary';
export const MAX_NARRATIVE_BODY = 1500;
export const PDF_MAX_SECTIONS = 20;
export const PDF_MAX_FIGURES = 40;
export const PDF_MAX_TEXT = 4000;
