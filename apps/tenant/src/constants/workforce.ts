import { EMPLOYMENT_STATUSES, REGISTRATION_BODIES, WORKFORCE_COMPLIANCE_STATES, OUTSTANDING_KINDS } from '@growthplug-care/shared-types';
import type { PersonRecordKind } from '../interfaces/workforce.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';
type ToneMap = Record<string, { tone: Tone; label: string }>;

/** Words as well as colour, so a state is clear without seeing the colour. */
export const WORKFORCE_STATE_TONES: ToneMap = {
  COMPLIANT: { tone: 'g', label: 'Up to date' },
  ATTENTION: { tone: 'a', label: 'Needs attention' },
  NON_COMPLIANT: { tone: 'r', label: 'Action needed' },
};

export const TRAINING_STATUS_TONES: ToneMap = {
  COMPLIANT: { tone: 'g', label: 'In date' },
  EXPIRING: { tone: 'a', label: 'Expiring soon' },
  EXPIRED: { tone: 'r', label: 'Expired' },
  MISSING: { tone: 'r', label: 'Not done' },
};

export const DATED_STATE_TONES: ToneMap = {
  OK: { tone: 'g', label: 'In date' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
  NOT_RECORDED: { tone: 'n', label: 'Not recorded' },
};

export const OUTSTANDING_STATE_TONES: ToneMap = {
  MISSING: { tone: 'r', label: 'Not done' },
  EXPIRED: { tone: 'r', label: 'Expired' },
  EXPIRING: { tone: 'a', label: 'Expiring soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
  NOT_RECORDED: { tone: 'n', label: 'Not recorded' },
  NOT_COMPETENT: { tone: 'r', label: 'Not yet competent' },
};

export const OUTSTANDING_KIND_LABELS: Record<string, string> = {
  TRAINING: 'Training',
  REGISTRATION: 'Registration',
  COMPETENCY: 'Competency',
  SUPERVISION: 'Supervision',
  APPRAISAL: 'Appraisal',
};

export const EMPLOYMENT_STATUS_LABELS: Record<string, string> = { ACTIVE: 'Active', ON_LEAVE: 'On leave', SUSPENDED: 'Suspended', LEFT: 'Left' };

export const EMPLOYMENT_STATUS_OPTIONS = EMPLOYMENT_STATUSES.map((value) => ({ value, label: EMPLOYMENT_STATUS_LABELS[value] ?? value }));
export const WORKFORCE_STATE_OPTIONS = WORKFORCE_COMPLIANCE_STATES.map((value) => ({ value, label: WORKFORCE_STATE_TONES[value].label }));
export const OUTSTANDING_KIND_OPTIONS = OUTSTANDING_KINDS.map((value) => ({ value, label: OUTSTANDING_KIND_LABELS[value] }));
export const REGISTRATION_BODY_OPTIONS = REGISTRATION_BODIES.map((value) => ({ value, label: value }));

export const WORKFORCE_TABS = [
  { key: 'training', label: 'Training' },
  { key: 'qualifications', label: 'Qualifications' },
  { key: 'registration', label: 'Registration' },
  { key: 'competencies', label: 'Competencies' },
  { key: 'reviews', label: 'Supervision & appraisal' },
] as const;

export const PERSON_RECORD_TITLES: Record<PersonRecordKind, string> = {
  qualification: 'Add a qualification',
  registration: 'Add a professional registration',
  competency: 'Record a competency assessment',
  supervision: 'Record a supervision',
  appraisal: 'Record an appraisal',
};

export const WELLBEING_PAGE_HINT = 'A person is flagged after three sickness absences in a year, or when their last wellbeing check-in is more than four months old. Leave is not counted as sickness.';
