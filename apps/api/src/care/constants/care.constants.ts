import type { CarePlanDomain, CarePlanStatus } from '@growthplug-care/shared-types';

export const CARE_PLAN_ENTITY = 'CarePlan';
export const CARE_REFERENCE_PREFIX = 'CP';

/** Plan statuses that count as "in use" for a resident. */
export const IN_USE_PLAN_STATUSES: CarePlanStatus[] = ['ACTIVE', 'UNDER_REVIEW'];

/** Plans that are not finished: they block a second plan for the same domain. */
export const OPEN_PLAN_STATUSES: CarePlanStatus[] = ['DRAFT', 'ACTIVE', 'UNDER_REVIEW'];

/** Residents a plan or an assessment can be written for. */
export const PLANNABLE_RESIDENT_STATUSES = ['ASSESSMENT', 'OFFERED', 'ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'] as const;

/** Residents who are currently in the home's care, so day-to-day records and oversight apply. */
export const CARED_FOR_RESIDENT_STATUSES = ['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'] as const;

/** Days until a plan is next reviewed when the approver does not choose a date. Every plan is reviewed at least monthly. */
export const DEFAULT_REVIEW_DAYS: Record<CarePlanDomain, number> = {
  'Personal care': 30,
  'Mobility and falls': 30,
  'Nutrition and hydration': 30,
  'Skin integrity': 30,
  Continence: 30,
  'Medication support': 30,
  'Mental health and wellbeing': 30,
  Communication: 30,
  'Social and activities': 30,
  'End of life': 14,
  Other: 30,
};

/** A review date further away than this is refused. */
export const MAXIMUM_REVIEW_DAYS = 31;

export const REVIEW_REMINDER_WINDOW_DAYS = 7;
export const CARE_TASK_TITLE = 'Care plan review due';

// ── observations ─────────────────────────────────────────────────────────────
/** Entries can be written up to this long after the event, never in the future. */
export const MAXIMUM_BACKDATE_HOURS = 72;
export const FUTURE_TOLERANCE_MINUTES = 5;

/** Readings outside these limits are flagged. They are prompts for a clinical lead, not diagnoses. */
export const VITAL_FLAG_LIMITS = {
  systolic: { low: 90, high: 180 },
  diastolic: { low: 50, high: 110 },
  pulse: { low: 50, high: 120 },
  temperature: { low: 35.5, high: 38 },
  oxygen: { low: 92 },
  breathing: { low: 10, high: 25 },
  glucose: { low: 4, high: 15 },
} as const;

/** What a single reading may be at all; anything outside is a typing mistake and is refused. */
export const VALUE_LIMITS = {
  weight: { min: 20, max: 300 },
  systolic: { min: 40, max: 300 },
  diastolic: { min: 20, max: 200 },
  pulse: { min: 20, max: 250 },
  temperature: { min: 30, max: 45 },
  oxygen: { min: 50, max: 100 },
  breathing: { min: 4, max: 60 },
  fluid: { min: 0, max: 3000 },
  food: { min: 0, max: 100 },
  mood: { min: 1, max: 5 },
  glucose: { min: 1, max: 40 },
  bowel: { min: 0, max: 7 },
} as const;

export const WEIGHT_LOSS_FLAG = { thirtyDayPercent: 5, thirtyDays: 30, sixMonthPercent: 10, sixMonthDays: 183 } as const;

/** Fluid is judged for the day once the evening has started. */
export const LOW_FLUID = { dailyMillilitres: 1000, judgedFromHour: 18 } as const;

export const REPOSITIONING_INTERVAL_HOURS = 4;

/** Latest observations shown as charts on the resident page. */
export const SUMMARY_OBSERVATION_DAYS = 14;
export const OVERSIGHT_FLAG_DAYS = 7;
/** Residents assessed in memory for the computed oversight lists. */
export const MAX_RESIDENTS_ASSESSED = 2000;

export const FLAG_NOTIFICATION_REPEAT_MINUTES = 60;

/** Short factual notes for the resident access log: never clinical content. */
export const CARE_ACCESS_ACTIONS = {
  noteRewordingRequested: 'NOTE_REWORDING_REQUESTED',
  handoverWritten: 'HANDOVER_NOTE_WRITTEN',
  carerChanged: 'CARER_ASSIGNMENT_CHANGED',
  careRecorded: 'DAILY_CARE_RECORDED',
  journeyViewed: 'CARE_JOURNEY_VIEWED',
  formViewed: 'CARE_FORM_VIEWED',
  formSwitched: 'CARE_FORM_SWITCHED',
  medicalChanged: 'MEDICAL_RECORD_CHANGED',
  summaryViewed: 'CARE_SUMMARY_VIEWED',
  planViewed: 'CARE_PLAN_VIEWED',
  planChanged: 'CARE_PLAN_CHANGED',
  assessmentViewed: 'ASSESSMENT_VIEWED',
  assessmentRecorded: 'ASSESSMENT_RECORDED',
  observationsViewed: 'OBSERVATIONS_VIEWED',
  observationsRecorded: 'OBSERVATIONS_RECORDED',
} as const;
