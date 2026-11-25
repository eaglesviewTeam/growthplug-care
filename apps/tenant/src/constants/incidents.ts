import { INCIDENT_KINDS, INCIDENT_PERSON_TYPES, INCIDENT_STATUSES, type IncidentStatus } from '@growthplug-care/shared-types';
import type { Tone } from '@growthplug-care/shared-ui';

export const INCIDENT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  REPORTED: { tone: 'r', label: 'Reported' },
  TRIAGE: { tone: 'a', label: 'Being triaged' },
  INVESTIGATION: { tone: 'a', label: 'Investigating' },
  REVIEW: { tone: 'b', label: 'Waiting for review' },
  ACTION_MANAGEMENT: { tone: 'b', label: 'Putting things right' },
  CLOSED: { tone: 'g', label: 'Closed' },
};

export const INCIDENT_KIND_LABELS: Record<string, string> = {
  INCIDENT: 'Incident',
  NEAR_MISS: 'Near miss',
  ACCIDENT: 'Accident',
  HAZARD: 'Hazard',
};

export const INCIDENT_KIND_OPTIONS = INCIDENT_KINDS.map((value) => ({ value, label: INCIDENT_KIND_LABELS[value] }));
export const INCIDENT_STATUS_OPTIONS = INCIDENT_STATUSES.map((value) => ({ value, label: INCIDENT_STATUS_TONES[value].label }));

export const INCIDENT_PERSON_TYPE_LABELS: Record<string, string> = { RESIDENT: 'Resident', STAFF: 'Staff member', VISITOR: 'Visitor', OTHER: 'Someone else' };
export const INCIDENT_PERSON_TYPE_OPTIONS = INCIDENT_PERSON_TYPES.map((value) => ({ value, label: INCIDENT_PERSON_TYPE_LABELS[value] }));

/** Severity in the words people use when reporting. */
export const SEVERITY_HINTS: Record<string, string> = {
  LOW: 'No harm, or very minor.',
  MEDIUM: 'Some harm or disruption; first aid or a quick fix.',
  HIGH: 'Real harm, or could easily have been serious.',
  CRITICAL: 'Serious harm, danger to life, or needs reporting to others now.',
};

export const WORKFLOW_STEPS: Array<{ status: IncidentStatus; label: string }> = [
  { status: 'REPORTED', label: 'Reported' },
  { status: 'TRIAGE', label: 'Triage' },
  { status: 'INVESTIGATION', label: 'Investigation' },
  { status: 'REVIEW', label: 'Review' },
  { status: 'ACTION_MANAGEMENT', label: 'Actions' },
  { status: 'CLOSED', label: 'Closed' },
];

export const INCIDENT_SEVERITY_FILTER = 'severity';
