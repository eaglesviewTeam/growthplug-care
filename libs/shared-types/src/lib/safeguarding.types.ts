import type { LinkedActionView } from './corrective-action.types';
import type { RiskLevel } from './enums.types';

export const SAFEGUARDING_STATUSES = ['RAISED', 'ASSESSMENT', 'INVESTIGATION', 'FOLLOW_UP', 'CLOSED'] as const;
export type SafeguardingStatus = (typeof SAFEGUARDING_STATUSES)[number];

/** Where a case may go next. Closed cases can only be reopened to follow-up. */
export const SAFEGUARDING_TRANSITIONS: Record<SafeguardingStatus, SafeguardingStatus[]> = {
  RAISED: ['ASSESSMENT'],
  ASSESSMENT: ['INVESTIGATION', 'FOLLOW_UP', 'CLOSED'],
  INVESTIGATION: ['FOLLOW_UP'],
  FOLLOW_UP: ['INVESTIGATION', 'CLOSED'],
  CLOSED: ['FOLLOW_UP'],
};

/** Referral to an outside body, tracked apart from the internal case status. */
export const SAFEGUARDING_REFERRAL_STATUSES = ['NOT_REQUIRED', 'PENDING', 'REFERRED', 'ACKNOWLEDGED', 'OUTCOME_RECEIVED'] as const;
export type SafeguardingReferralStatus = (typeof SAFEGUARDING_REFERRAL_STATUSES)[number];
/** Referral statuses that mean the referral has been sent, so an agency and date are needed. */
export const SAFEGUARDING_SENT_REFERRAL_STATUSES: SafeguardingReferralStatus[] = ['REFERRED', 'ACKNOWLEDGED', 'OUTCOME_RECEIVED'];

export const SAFEGUARDING_CONCERN_CATEGORIES = [
  'Physical abuse',
  'Emotional or psychological abuse',
  'Sexual abuse',
  'Financial or material abuse',
  'Neglect and acts of omission',
  'Self-neglect',
  'Discriminatory abuse',
  'Domestic abuse',
  'Modern slavery',
  'Organisational abuse',
  'Other',
] as const;

/** What happens to a case's history when it is read or changed. */
export const SAFEGUARDING_ACCESS_ACTIONS = [
  'VIEWED',
  'CREATED',
  'UPDATED',
  'STATUS_CHANGED',
  'LEAD_ASSIGNED',
  'REFERRAL_UPDATED',
  'COMMENTED',
  'ACTIVITY_VIEWED',
  'EVIDENCE_ADDED',
  'EVIDENCE_VIEWED',
  'EVIDENCE_DOWNLOADED',
] as const;
export type SafeguardingAccessAction = (typeof SAFEGUARDING_ACCESS_ACTIONS)[number];

export interface SafeguardingSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  concernCategory: string;
  individualName: string;
  status: SafeguardingStatus;
  severity: RiskLevel;
  referralStatus: SafeguardingReferralStatus;
  isConfidential: boolean;
  raisedAt: string;
  leadId: string | null;
  leadName: string | null;
  reviewDate: string | null;
  isReviewDue: boolean;
}

export interface SafeguardingReferralView {
  status: SafeguardingReferralStatus;
  agency: string | null;
  reference: string | null;
  date: string | null;
  notes: string | null;
}

export interface SafeguardingPermissions {
  canEdit: boolean;
  canAssign: boolean;
  canClose: boolean;
  canViewHistory: boolean;
  canRaiseAction: boolean;
}

export interface SafeguardingDetail extends SafeguardingSummary {
  individualReference: string | null;
  occurredAt: string | null;
  description: string;
  protectiveActions: string | null;
  /** Null for a confidential report when the viewer is not allowed to know who raised it. */
  reporterId: string | null;
  reporterName: string | null;
  reporterHidden: boolean;
  riskAssessment: string | null;
  referral: SafeguardingReferralView;
  investigationNotes: string | null;
  outcome: string | null;
  followUpActions: string | null;
  closedAt: string | null;
  closedByName: string | null;
  closureComments: string | null;
  allowedTransitions: SafeguardingStatus[];
  linkedActions: LinkedActionView[];
  permissions: SafeguardingPermissions;
}

export interface SafeguardingAccessEntryView {
  id: string;
  userName: string;
  action: SafeguardingAccessAction | string;
  detail: string | null;
  createdAt: string;
}

/** What someone who may only raise concerns gets back: the id only if they can read the case. */
export interface SafeguardingRaised {
  id: string | null;
  reference: string;
}

/** Counts only, so the dashboard never carries case detail. */
export interface SafeguardingStats {
  open: number;
  awaitingAssignment: number;
  referralsPending: number;
  reviewsDue: number;
}
