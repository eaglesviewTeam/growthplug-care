import type { LinkedActionView } from './corrective-action.types';
import type { RiskLevel } from './enums.types';

export const INCIDENT_KINDS = ['INCIDENT', 'NEAR_MISS', 'ACCIDENT', 'HAZARD'] as const;
export type IncidentKind = (typeof INCIDENT_KINDS)[number];

/** In workflow order: Reported → Triage → Investigation → Review → Action Management → Closure. */
export const INCIDENT_STATUSES = ['REPORTED', 'TRIAGE', 'INVESTIGATION', 'REVIEW', 'ACTION_MANAGEMENT', 'CLOSED'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_PERSON_TYPES = ['RESIDENT', 'STAFF', 'VISITOR', 'OTHER'] as const;
export type IncidentPersonType = (typeof INCIDENT_PERSON_TYPES)[number];

/** The categories every organisation starts with; they can be renamed, switched off or added to. */
export const DEFAULT_INCIDENT_CATEGORIES = [
  'Falls',
  'Medication-related events',
  'Accidents',
  'Injuries',
  'Safeguarding concerns',
  'Behaviour-related incidents',
  'Equipment-related incidents',
  'Environmental hazards',
  'Fire and safety events',
  'Other operational incidents',
] as const;

/** A reported incident that nobody has triaged within this many hours is flagged as late. */
export const INCIDENT_TRIAGE_DUE_HOURS = 24;

export interface IncidentPerson {
  name: string;
  role: string;
  type: IncidentPersonType;
}

export interface IncidentWitness {
  name: string;
  contact: string;
  statement: string;
}

export interface IncidentExternalNotification {
  agency: string;
  notifiedAt: string;
  reference: string;
  body: string;
}

export interface IncidentCategoryView {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface IncidentEscalationRuleView {
  id: string;
  name: string;
  minimumSeverity: RiskLevel;
  categoryId: string | null;
  categoryName: string | null;
  notifyHomeManager: boolean;
  notifyUserIds: string[];
  notifyUserNames: string[];
  requireExternalReview: boolean;
  isActive: boolean;
}

export interface IncidentSummary {
  id: string;
  reference: string;
  title: string;
  kind: IncidentKind;
  categoryId: string;
  categoryName: string;
  careHomeId: string;
  careHomeName: string;
  incidentAt: string;
  reportedAt: string;
  severity: RiskLevel;
  status: IncidentStatus;
  reporterName: string;
  investigatorId: string | null;
  investigatorName: string | null;
  escalatedAt: string | null;
  /** Still waiting to be triaged after the allowed time. */
  isTriageLate: boolean;
}

export interface IncidentPermissions {
  /** Change the report's details while it is open. */
  canEdit: boolean;
  canStartTriage: boolean;
  canCompleteTriage: boolean;
  canSubmitInvestigation: boolean;
  /** Approve or return the investigation, and close the incident. */
  canReview: boolean;
  canClose: boolean;
  canRaiseAction: boolean;
}

export interface IncidentDetail extends IncidentSummary {
  location: string | null;
  description: string;
  peopleInvolved: IncidentPerson[];
  witnesses: IncidentWitness[];
  immediateActions: string | null;
  injuryDetails: string | null;
  potentialConsequences: string | null;
  investigationFindings: string | null;
  rootCause: string | null;
  lessonsLearned: string | null;
  externalNotifications: IncidentExternalNotification[];
  /** An escalation rule asks for this incident to be checked for external reporting. */
  requiresExternalReview: boolean;
  closedAt: string | null;
  closedByName: string | null;
  closureComments: string | null;
  linkedActions: Array<LinkedActionView & { title: string }>;
  permissions: IncidentPermissions;
}

export interface IncidentCreated {
  id: string;
  reference: string;
}

export interface IncidentStats {
  /** Reported but not yet closed. */
  open: number;
  awaitingTriage: number;
  critical: number;
  awaitingReview: number;
  /** Corrective actions raised from incidents that are past their due date. */
  overdueActions: number;
}
