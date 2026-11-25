import {
  ASSESSMENT_DEFINITIONS,
  ASSESSMENT_TYPES,
  CARE_PLAN_DOMAINS,
  CARE_PLAN_STATUSES,
  CARE_PLAN_STATUS_LABELS,
  CARE_REVIEW_OUTCOMES,
  CARE_REVIEW_OUTCOME_LABELS,
  OBSERVATION_TYPE_LABELS,
  OVERSIGHT_KINDS,
  OVERSIGHT_KIND_LABELS,
  REPOSITIONING_POSITIONS,
  VITAL_LABELS,
  type OversightKind,
} from '@growthplug-care/shared-types';
import type { ObservationFieldSet } from '../interfaces/care.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const CARE_RESTRICTED_NOTICE = 'Health information: access is recorded.';

export const CARE_PLAN_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'b', label: CARE_PLAN_STATUS_LABELS.DRAFT },
  ACTIVE: { tone: 'g', label: CARE_PLAN_STATUS_LABELS.ACTIVE },
  UNDER_REVIEW: { tone: 'a', label: CARE_PLAN_STATUS_LABELS.UNDER_REVIEW },
  ARCHIVED: { tone: 'n', label: CARE_PLAN_STATUS_LABELS.ARCHIVED },
};

/** Words as well as colour. */
export const REVIEW_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  NONE: { tone: 'n', label: 'No date set' },
  OK: { tone: 'g', label: 'On track' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
};

export const RISK_LEVEL_TONES: Record<string, { tone: Tone; label: string }> = {
  LOW: { tone: 'g', label: 'Low' },
  MEDIUM: { tone: 'a', label: 'Medium' },
  HIGH: { tone: 'r', label: 'High' },
  CRITICAL: { tone: 'r', label: 'Very high' },
};

export const CARE_PLAN_DOMAIN_OPTIONS = CARE_PLAN_DOMAINS.map((domain) => ({ value: domain, label: domain }));
export const CARE_PLAN_STATUS_OPTIONS = CARE_PLAN_STATUSES.map((status) => ({ value: status, label: CARE_PLAN_STATUS_LABELS[status] }));
export const REVIEW_OUTCOME_OPTIONS = CARE_REVIEW_OUTCOMES.map((outcome) => ({ value: outcome, label: CARE_REVIEW_OUTCOME_LABELS[outcome] }));
export const REVIEW_STATE_OPTIONS = [
  { value: 'OVERDUE', label: 'Review overdue' },
  { value: 'DUE_SOON', label: 'Review due within a week' },
];
export const ASSESSMENT_TYPE_OPTIONS = ASSESSMENT_TYPES.map((type) => ({ value: type, label: ASSESSMENT_DEFINITIONS[type].label }));

export const OVERSIGHT_KIND_OPTIONS = OVERSIGHT_KINDS.map((kind) => ({ value: kind, label: OVERSIGHT_KIND_LABELS[kind] }));

/** The tile order on the oversight page, with the key in the counts and a plain explanation. */
export const OVERSIGHT_TILES: Array<{ kind: OversightKind; countKey: string; label: string; tone: Exclude<Tone, 'n'> }> = [
  { kind: 'REVIEWS_OVERDUE', countKey: 'reviewsOverdue', label: 'Plan reviews overdue', tone: 'r' },
  { kind: 'ASSESSMENTS_OVERDUE', countKey: 'assessmentsOverdue', label: 'Assessments overdue', tone: 'r' },
  { kind: 'FLAGGED_OBSERVATIONS', countKey: 'flaggedObservations', label: 'Flagged readings this week', tone: 'a' },
  { kind: 'NO_ACTIVE_PLAN', countKey: 'residentsWithoutPlan', label: 'No care plan in use', tone: 'a' },
  { kind: 'WEIGHT_LOSS', countKey: 'weightLoss', label: 'Recent weight loss', tone: 'a' },
  { kind: 'HIGH_RISK_OUTSTANDING', countKey: 'highRiskOutstanding', label: 'High risk, no matching plan', tone: 'r' },
  { kind: 'REPOSITIONING_OVERDUE', countKey: 'repositioningOverdue', label: 'Repositioning overdue', tone: 'r' },
  { kind: 'PLANS_AWAITING_APPROVAL', countKey: 'plansAwaitingApproval', label: 'Plans to approve', tone: 'b' },
];

export const EMPTY_PLAN_FORM = { residentId: '', domain: '', title: '', summary: '', goals: '', interventions: '', risks: '', preferences: '' };

/** What to ask for each kind of observation. A vitals entry is saved as one row per measurement. */
export const OBSERVATION_FIELD_SETS: Record<string, ObservationFieldSet[]> = {
  VITALS: [
    { type: 'VITALS', unit: 'mmHg', label: `${VITAL_LABELS.mmHg} (top / bottom)`, hint: 'For example 120 and 80', primary: { label: 'Top number', step: '1', min: 40, max: 300 }, secondary: { label: 'Bottom number', step: '1', min: 20, max: 200 } },
    { type: 'VITALS', unit: 'bpm', label: VITAL_LABELS.bpm, primary: { label: 'Beats per minute', step: '1', min: 20, max: 250 } },
    { type: 'VITALS', unit: '°C', label: VITAL_LABELS['°C'], primary: { label: 'Degrees', step: '0.1', min: 30, max: 45 } },
    { type: 'VITALS', unit: '%', label: VITAL_LABELS['%'], primary: { label: 'Percent', step: '1', min: 50, max: 100 } },
    { type: 'VITALS', unit: 'breaths/min', label: VITAL_LABELS['breaths/min'], primary: { label: 'Breaths per minute', step: '1', min: 4, max: 60 } },
  ],
  WEIGHT: [{ type: 'WEIGHT', label: OBSERVATION_TYPE_LABELS.WEIGHT, primary: { label: 'Weight in kg', step: '0.1', min: 20, max: 300 } }],
  FLUID_INTAKE: [{ type: 'FLUID_INTAKE', label: OBSERVATION_TYPE_LABELS.FLUID_INTAKE, primary: { label: 'Millilitres', step: '10', min: 0, max: 3000 } }],
  FOOD_INTAKE: [{ type: 'FOOD_INTAKE', label: OBSERVATION_TYPE_LABELS.FOOD_INTAKE, hint: 'Roughly how much of the meal was eaten', primary: { label: 'Percent eaten', step: '5', min: 0, max: 100 } }],
  BLOOD_GLUCOSE: [{ type: 'BLOOD_GLUCOSE', label: OBSERVATION_TYPE_LABELS.BLOOD_GLUCOSE, primary: { label: 'mmol/L', step: '0.1', min: 1, max: 40 } }],
  BOWEL: [{ type: 'BOWEL', label: OBSERVATION_TYPE_LABELS.BOWEL, hint: 'Bristol chart type 1 to 7, or 0 if none', primary: { label: 'Type', step: '1', min: 0, max: 7 } }],
  MOOD: [{ type: 'MOOD', label: OBSERVATION_TYPE_LABELS.MOOD, hint: '1 is very low, 5 is very good', primary: { label: 'Mood 1 to 5', step: '1', min: 1, max: 5 } }],
  REPOSITIONING: [{ type: 'REPOSITIONING', label: OBSERVATION_TYPE_LABELS.REPOSITIONING, choices: REPOSITIONING_POSITIONS }],
  OTHER: [{ type: 'OTHER', label: OBSERVATION_TYPE_LABELS.OTHER, text: true }],
};

export const OBSERVATION_TYPE_OPTIONS = Object.keys(OBSERVATION_FIELD_SETS).map((type) => ({ value: type, label: OBSERVATION_TYPE_LABELS[type as keyof typeof OBSERVATION_TYPE_LABELS] }));
