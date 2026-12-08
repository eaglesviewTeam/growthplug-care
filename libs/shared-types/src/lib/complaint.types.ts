import type { RiskLevel } from './enums.types';
import type { DutyOfCandourAnswer, NotifiableAnswer, ResolvedAnswer } from './compliance-feedback.types';
import type { LinkedActionView } from './corrective-action.types';

export const COMPLAINT_STATUSES = ['RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE', 'RESOLVED', 'CLOSED'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/** The steps in order, as shown on the stepper. */
export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  RECEIVED: 'Received',
  ACKNOWLEDGED: 'Acknowledged',
  ASSIGNED: 'Assigned',
  INVESTIGATION: 'Investigation',
  RESPONSE: 'Response',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

export const COMPLAINT_OUTCOMES = ['UPHELD', 'PARTIALLY_UPHELD', 'NOT_UPHELD', 'WITHDRAWN'] as const;
export type ComplaintOutcome = (typeof COMPLAINT_OUTCOMES)[number];

export const COMPLAINT_CATEGORIES = [
  'Care and treatment',
  'Staff attitude or conduct',
  'Communication',
  'Food and nutrition',
  'Cleanliness and environment',
  'Medication',
  'Personal belongings',
  'Fees and billing',
  'Safety',
  'Activities and social life',
  'Other',
] as const;

export const COMMUNICATION_DIRECTIONS = ['INBOUND', 'OUTBOUND'] as const;
export type CommunicationDirection = (typeof COMMUNICATION_DIRECTIONS)[number];

export const COMMUNICATION_CHANNELS = ['Phone', 'Email', 'Letter', 'In person', 'Other'] as const;
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number];

/** MET once the complaint has been acknowledged and answered; otherwise how close the next deadline is. */
export const COMPLAINT_DEADLINE_STATES = ['ON_TRACK', 'DUE_SOON', 'OVERDUE', 'MET'] as const;
export type ComplaintDeadlineState = (typeof COMPLAINT_DEADLINE_STATES)[number];

export interface ComplaintSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  category: string;
  receivedAt: string;
  complainantName: string;
  status: ComplaintStatus;
  outcome: ComplaintOutcome | null;
  handlerId: string | null;
  handlerName: string | null;
  acknowledgementDue: string;
  acknowledgedAt: string | null;
  responseDeadline: string;
  responseSentAt: string | null;
  /** Which deadline is being counted: the acknowledgement first, then the response. */
  nextDeadline: 'ACKNOWLEDGEMENT' | 'RESPONSE' | null;
  nextDeadlineDate: string | null;
  deadlineState: ComplaintDeadlineState;
  /** Whole days to the next deadline; negative once it has passed. Null when nothing is counting. */
  daysRemaining: number | null;
  isOverdue: boolean;
  reopenCount: number;
  severity: RiskLevel | null;
  investigationRequired: boolean | null;
}

export interface ComplaintCommunicationView {
  id: string;
  direction: CommunicationDirection;
  channel: string;
  summary: string;
  occurredAt: string;
  recordedByName: string;
}

export interface ComplaintDetail extends ComplaintSummary {
  complainantEmail: string | null;
  complainantPhone: string | null;
  relationshipToResident: string | null;
  residentName: string | null;
  description: string;
  desiredOutcome: string | null;
  investigationDetails: string | null;
  resolution: string | null;
  closedAt: string | null;
  satisfactionRating: number | null;
  satisfactionComments: string | null;
  providerType: string | null;
  channel: string | null;
  receivedById: string | null;
  receivedByName: string | null;
  residentId: string | null;
  relatedIncidentId: string | null;
  relatedIncidentReference: string | null;
  dutyOfCandour: DutyOfCandourAnswer | null;
  notifiable: NotifiableAnswer | null;
  actionsAlreadyTaken: string | null;
  acknowledgementMethod: string | null;
  resolvedState: ResolvedAnswer | null;
  lessonsLearned: string | null;
  communications: ComplaintCommunicationView[];
  actions: LinkedActionView[];
  /** What the viewer may do now, decided by the server. */
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canClose: boolean;
    canReopen: boolean;
    canRecordSatisfaction: boolean;
    /** The step the viewer can record next, or null when none. */
    nextStep: ComplaintStatus | null;
  };
}

export interface ComplaintCreated {
  id: string;
  reference: string;
}

export interface ComplaintStats {
  open: number;
  unacknowledged: number;
  overdue: number;
  dueSoon: number;
  reopened: number;
}
