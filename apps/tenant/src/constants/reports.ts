import { REPORT_GROUPS } from '@growthplug-care/shared-types';

/** The order and one-line purpose of each group on the reports page. */
export const REPORT_GROUP_INTRO: Record<(typeof REPORT_GROUPS)[number], string> = {
  Compliance: 'Where each home stands against its requirements.',
  Audits: 'Audit results and what they found.',
  Actions: 'Work that was raised to put things right.',
  'Incidents and risk': 'What went wrong, how often, and what could.',
  Complaints: 'What people have told you and how it was handled.',
  People: 'Policy acknowledgement and staff training.',
  'Schedules and timesheets': 'Who was rostered, who worked, and what it came to.',
  Group: 'Homes side by side.',
};

export const REPORT_EXPORT_BUTTONS = [
  { format: 'csv', label: 'CSV' },
  { format: 'xlsx', label: 'Excel' },
  { format: 'pdf', label: 'PDF' },
] as const;

export const REPORT_FILTER_FALLBACK_LABELS = { status: 'Status', category: 'Category', ownerId: 'Owner' } as const;
export const REPORT_PAGE_SIZE = 25;
