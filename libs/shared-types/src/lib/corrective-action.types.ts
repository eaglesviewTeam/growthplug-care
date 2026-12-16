import type { ActionChecklistItemView, ActionPersonView } from './action-follow-up.types';
import type { RiskLevel } from './enums.types';

export const CORRECTIVE_ACTION_STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'CLOSED', 'REJECTED', 'CANCELLED', 'REOPENED'] as const;
export type CorrectiveActionStatus = (typeof CORRECTIVE_ACTION_STATUSES)[number];

export const CORRECTIVE_ACTION_SOURCES = ['AUDIT_FINDING', 'COMPLIANCE_REVIEW', 'INCIDENT', 'SAFEGUARDING', 'RISK', 'COMPLAINT', 'CQC_ASSESSMENT', 'INSPECTION', 'REGULATORY_BREACH', 'MANUAL'] as const;
export type CorrectiveActionSource = (typeof CORRECTIVE_ACTION_SOURCES)[number];

/** Statuses where work is still to be done, so the due date can be missed. */
export const WORKABLE_ACTION_STATUSES: CorrectiveActionStatus[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REJECTED', 'REOPENED'];
/** Statuses that are finished or waiting on someone else, so nothing is overdue. */
export const SETTLED_ACTION_STATUSES: CorrectiveActionStatus[] = ['VERIFIED', 'CLOSED', 'CANCELLED'];

export interface CorrectiveActionSummary {
  id: string;
  reference: string;
  title: string;
  careHomeId: string;
  careHomeName: string;
  sourceType: CorrectiveActionSource;
  sourceId: string | null;
  sourceReference: string | null;
  priority: RiskLevel;
  riskLevel: RiskLevel | null;
  ownerId: string | null;
  ownerName: string | null;
  managerId: string | null;
  managerName: string | null;
  raisedAt: string;
  dueDate: string;
  status: CorrectiveActionStatus;
  progress: number;
  isOverdue: boolean;
}

export interface CorrectiveActionDetail extends CorrectiveActionSummary {
  description: string | null;
  sourceTitle: string | null;
  /** Where to open the record this action came from, or null for a manual action. */
  sourceLink: string | null;
  actionPlan: string | null;
  /** Why the gap happened. */
  rootCause: string | null;
  verificationRequirements: string | null;
  /** The risk assessment that measures what this action means for residents, when one is linked. */
  riskId: string | null;
  risk: { id: string; reference: string; title: string } | null;
  /** Staff who need training because of the gap. Recorded for inspectors; they do not close the action. */
  trainingStaff: ActionPersonView[];
  /** Steps of the plan and things to verify, each tickable. */
  checklist: ActionChecklistItemView[];
  submittedAt: string | null;
  verifiedAt: string | null;
  verifiedByName: string | null;
  verificationComments: string | null;
  closureComments: string | null;
  closedAt: string | null;
  /** What the viewer may do right now, decided by the server. */
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canWork: boolean;
    canVerify: boolean;
    canClose: boolean;
    canReopen: boolean;
    canCancel: boolean;
  };
}

export interface CorrectiveActionStatsSummary {
  open: number;
  dueToday: number;
  overdue: number;
  awaitingVerification: number;
  completed: number;
  highPriority: number;
}

/** The action(s) raised from one finding or review, shown next to it. */
export interface LinkedActionView {
  id: string;
  reference: string;
  title?: string;
  status: CorrectiveActionStatus;
}
