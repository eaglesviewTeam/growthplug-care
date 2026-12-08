import type { CqcRating } from './enums.types';

/** Where something on the overview's "Needs attention" list comes from. */
export type AttentionSource = 'ACTION' | 'AUDIT' | 'APPROVAL';
export type AttentionState = 'OVERDUE' | 'DUE_SOON' | 'PENDING';

export interface AttentionItem {
  id: string;
  reference: string;
  title: string;
  source: AttentionSource;
  dueDate: string | null;
  state: AttentionState;
  careHomeName: string | null;
}

/**
 * Counts for the tiles of the Compliance overview. A tile the person cannot see (no permission in any home) is null,
 * so the page leaves it out rather than showing zero.
 */
export interface ComplianceOverviewSummary {
  inspections: { mockThisQuarter: number; inProgress: number; awaitingApproval: number; latestOfficial: { rating: CqcRating; inspectedAt: string; careHomeName: string } | null } | null;
  audits: { outstanding: number; overdue: number; internal: number; external: number } | null;
  actions: { open: number; overdue: number; inspection: number; audit: number; feedback: number } | null;
  feedback: { openComplaints: number; complimentsThisMonth: number; openIncidents: number } | null;
  needsAttention: AttentionItem[];
}

/** How many days ahead counts as due soon on the overview. */
export const ATTENTION_DUE_SOON_DAYS = 7;
