// Care and clinical oversight types shared by the API and the tenant app.
import type { RiskLevel } from './enums.types';

// ── care plans ───────────────────────────────────────────────────────────────
export const CARE_PLAN_DOMAINS = [
  'Personal care',
  'Mobility and falls',
  'Nutrition and hydration',
  'Skin integrity',
  'Continence',
  'Medication support',
  'Mental health and wellbeing',
  'Communication',
  'Social and activities',
  'End of life',
  'Other',
] as const;
export type CarePlanDomain = (typeof CARE_PLAN_DOMAINS)[number];

export const CARE_PLAN_STATUSES = ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED'] as const;
export type CarePlanStatus = (typeof CARE_PLAN_STATUSES)[number];

export const CARE_PLAN_STATUS_LABELS: Record<CarePlanStatus, string> = {
  DRAFT: 'Draft: waiting for approval',
  ACTIVE: 'In use',
  UNDER_REVIEW: 'Review due',
  ARCHIVED: 'Archived',
};

export const CARE_REVIEW_OUTCOMES = ['NO_CHANGE', 'UPDATED', 'ESCALATED'] as const;
export type CareReviewOutcome = (typeof CARE_REVIEW_OUTCOMES)[number];

export const CARE_REVIEW_OUTCOME_LABELS: Record<CareReviewOutcome, string> = {
  NO_CHANGE: 'No change needed',
  UPDATED: 'Plan needs updating',
  ESCALATED: 'Escalated to a clinical lead',
};

/** Where a date sits against today. NONE when there is no date to judge. */
export const CARE_DATE_STATES = ['NONE', 'OK', 'DUE_SOON', 'OVERDUE'] as const;
export type CareDateState = (typeof CARE_DATE_STATES)[number];

/** Days ahead when a review or assessment starts to show as due soon. */
export const CARE_DUE_SOON_DAYS = 7;

const DAY = 86_400_000;

/** Whole days compared at UTC midnight, so a review due today is DUE_SOON and one due yesterday is OVERDUE. */
export function classifyCareDate(date: Date | string | null | undefined, now: Date = new Date(), soonDays: number = CARE_DUE_SOON_DAYS): CareDateState {
  if (!date) return 'NONE';
  const target = new Date(date);
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startOfTarget = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  if (startOfTarget < startOfToday) return 'OVERDUE';
  if (startOfTarget - startOfToday <= soonDays * DAY) return 'DUE_SOON';
  return 'OK';
}

// ── assessments ──────────────────────────────────────────────────────────────
export const ASSESSMENT_TYPES = ['PRE_ADMISSION', 'FALLS', 'PRESSURE_ULCER', 'NUTRITION', 'MOBILITY', 'MENTAL_CAPACITY', 'PAIN', 'CONTINENCE', 'OTHER'] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export interface AssessmentOption {
  label: string;
  points: number;
}

export interface AssessmentQuestion {
  id: string;
  label: string;
  options: AssessmentOption[];
}

export interface AssessmentBand {
  /** Highest score that still falls in this band. */
  max: number;
  riskLevel: RiskLevel;
  label: string;
}

export interface AssessmentDefinition {
  type: AssessmentType;
  label: string;
  description: string;
  /** Free-form assessments have no questions: the assessor records the level and a written outcome. */
  freeForm: boolean;
  questions: AssessmentQuestion[];
  bands: AssessmentBand[];
  /** The care plan domain a HIGH or CRITICAL result points at. */
  carePlanDomain: CarePlanDomain;
  /** Days until the next one is due, by result. Null means it is not repeated on a schedule. */
  reviewDays: Record<RiskLevel, number | null>;
}

/**
 * NOTE: these tools are configurable, simplified versions written to prompt a consistent conversation.
 * They are not validated clinical instruments (Waterlow, MUST, STRATIFY and so on). Staff must not treat
 * a score as a replacement for a validated tool or for clinical judgement.
 */
export const ASSESSMENT_TOOL_NOTICE =
  'These assessment tools are simplified versions to help you record things consistently. They do not replace a validated clinical tool or your own clinical judgement.';

const scale = (labels: string[], start = 0): AssessmentOption[] => labels.map((label, index) => ({ label, points: start + index }));
const yesNo = (yes: number): AssessmentOption[] => [{ label: 'No', points: 0 }, { label: 'Yes', points: yes }];
const independence = (labels: string[] = ['Independent', 'Needs prompting or supervision', 'Needs help from one person', 'Needs two people or a hoist']): AssessmentOption[] => scale(labels);

export const ASSESSMENT_DEFINITIONS: Record<AssessmentType, AssessmentDefinition> = {
  PRE_ADMISSION: {
    type: 'PRE_ADMISSION',
    label: 'Pre-admission assessment',
    description: 'A summary of needs before moving in, to decide whether the home can meet them.',
    freeForm: false,
    carePlanDomain: 'Personal care',
    reviewDays: { LOW: null, MEDIUM: null, HIGH: null, CRITICAL: null },
    questions: [
      { id: 'personalCare', label: 'Help needed with personal care', options: scale(['Independent', 'Some help', 'Full help']) },
      { id: 'mobility', label: 'Help needed to move around', options: scale(['Independent', 'Some help', 'Full help or hoist']) },
      { id: 'nutrition', label: 'Eating and drinking needs', options: scale(['Eats and drinks independently', 'Needs encouragement or modified diet', 'Needs feeding or specialist support']) },
      { id: 'behaviour', label: 'Confusion or distressed behaviour', options: scale(['None', 'Mild', 'Moderate', 'Severe']) },
      { id: 'medicines', label: 'Medicines', options: scale(['Takes own', 'Needs prompting', 'Staff give all medicines']) },
      { id: 'complexity', label: 'Health needs', options: [{ label: 'Stable', points: 0 }, { label: 'Some ongoing needs', points: 2 }, { label: 'Complex or changing needs', points: 3 }] },
    ],
    bands: [
      { max: 3, riskLevel: 'LOW', label: 'Lower level of need' },
      { max: 7, riskLevel: 'MEDIUM', label: 'Moderate level of need' },
      { max: 10, riskLevel: 'HIGH', label: 'High level of need' },
      { max: 14, riskLevel: 'CRITICAL', label: 'Very high level of need' },
    ],
  },
  FALLS: {
    type: 'FALLS',
    label: 'Falls risk',
    description: 'How likely the person is to fall, from their history, movement and medicines.',
    freeForm: false,
    carePlanDomain: 'Mobility and falls',
    reviewDays: { LOW: 90, MEDIUM: 30, HIGH: 30, CRITICAL: 14 },
    questions: [
      { id: 'history', label: 'Falls in the last 12 months', options: [{ label: 'None', points: 0 }, { label: 'One', points: 2 }, { label: 'More than one', points: 4 }] },
      { id: 'walking', label: 'How they walk', options: [{ label: 'Independent', points: 0 }, { label: 'Uses an aid', points: 1 }, { label: 'Needs help from one person', points: 3 }, { label: 'Needs two people or a hoist', points: 4 }] },
      { id: 'awareness', label: 'Confusion or poor awareness of risk', options: [{ label: 'None', points: 0 }, { label: 'Sometimes', points: 2 }, { label: 'Often', points: 3 }] },
      { id: 'medicines', label: 'Medicines that can cause drowsiness or low blood pressure', options: [{ label: 'None', points: 0 }, { label: 'One or two', points: 1 }, { label: 'Three or more', points: 2 }] },
      { id: 'toileting', label: 'Urgency or night-time toileting', options: [{ label: 'No', points: 0 }, { label: 'Sometimes', points: 1 }, { label: 'Often', points: 2 }] },
      { id: 'sight', label: 'Sight problems that are not corrected', options: yesNo(1) },
    ],
    bands: [
      { max: 3, riskLevel: 'LOW', label: 'Low risk of falling' },
      { max: 7, riskLevel: 'MEDIUM', label: 'Medium risk of falling' },
      { max: 11, riskLevel: 'HIGH', label: 'High risk of falling' },
      { max: 16, riskLevel: 'CRITICAL', label: 'Very high risk of falling' },
    ],
  },
  PRESSURE_ULCER: {
    type: 'PRESSURE_ULCER',
    label: 'Pressure ulcer risk',
    description: 'How likely the skin is to break down from pressure.',
    freeForm: false,
    carePlanDomain: 'Skin integrity',
    reviewDays: { LOW: 30, MEDIUM: 14, HIGH: 7, CRITICAL: 7 },
    questions: [
      { id: 'skin', label: 'Skin condition', options: [{ label: 'Healthy', points: 0 }, { label: 'Dry, thin or fragile', points: 1 }, { label: 'Red or broken', points: 3 }] },
      { id: 'mobility', label: 'Movement', options: [{ label: 'Moves freely', points: 0 }, { label: 'Restless or fidgety', points: 1 }, { label: 'Limited movement', points: 2 }, { label: 'Bed or chair bound', points: 3 }] },
      { id: 'appetite', label: 'Appetite and eating', options: [{ label: 'Good', points: 0 }, { label: 'Poor', points: 1 }, { label: 'Very poor', points: 2 }] },
      { id: 'continence', label: 'Continence', options: [{ label: 'Continent', points: 0 }, { label: 'Occasionally incontinent', points: 1 }, { label: 'Usually incontinent', points: 2 }] },
      { id: 'sensation', label: 'Feeling in the skin', options: [{ label: 'Normal', points: 0 }, { label: 'Reduced', points: 2 }] },
      { id: 'previous', label: 'Pressure ulcers', options: [{ label: 'None', points: 0 }, { label: 'Had one before', points: 2 }, { label: 'Has one now', points: 3 }] },
    ],
    bands: [
      { max: 4, riskLevel: 'LOW', label: 'Low risk' },
      { max: 8, riskLevel: 'MEDIUM', label: 'Medium risk' },
      { max: 12, riskLevel: 'HIGH', label: 'High risk' },
      { max: 15, riskLevel: 'CRITICAL', label: 'Very high risk' },
    ],
  },
  NUTRITION: {
    type: 'NUTRITION',
    label: 'Nutrition screening',
    description: 'A short screen for weight loss and under-nutrition, in the style of the MUST steps.',
    freeForm: false,
    carePlanDomain: 'Nutrition and hydration',
    reviewDays: { LOW: 30, MEDIUM: 30, HIGH: 14, CRITICAL: 7 },
    questions: [
      { id: 'bmi', label: 'Body mass index (BMI)', options: [{ label: 'Over 20', points: 0 }, { label: '18.5 to 20', points: 1 }, { label: 'Under 18.5', points: 2 }] },
      { id: 'weightLoss', label: 'Unplanned weight loss in the last 3 to 6 months', options: [{ label: 'Less than 5%', points: 0 }, { label: '5% to 10%', points: 1 }, { label: 'More than 10%', points: 2 }] },
      { id: 'acuteIllness', label: 'Acutely ill and unlikely to eat for more than 5 days', options: yesNo(2) },
    ],
    bands: [
      { max: 0, riskLevel: 'LOW', label: 'Low risk' },
      { max: 1, riskLevel: 'MEDIUM', label: 'Medium risk' },
      { max: 6, riskLevel: 'HIGH', label: 'High risk' },
    ],
  },
  MOBILITY: {
    type: 'MOBILITY',
    label: 'Mobility and moving and handling',
    description: 'How the person moves and the help or equipment they need.',
    freeForm: false,
    carePlanDomain: 'Mobility and falls',
    reviewDays: { LOW: 90, MEDIUM: 60, HIGH: 30, CRITICAL: 30 },
    questions: [
      { id: 'transfers', label: 'Getting from bed to chair', options: independence() },
      { id: 'walking', label: 'Walking', options: [{ label: 'Independent', points: 0 }, { label: 'Uses an aid', points: 1 }, { label: 'Needs help from one person', points: 2 }, { label: 'Does not walk', points: 3 }] },
      { id: 'balance', label: 'Balance', options: [{ label: 'Steady', points: 0 }, { label: 'Some unsteadiness', points: 1 }, { label: 'Unsteady', points: 3 }] },
      { id: 'equipment', label: 'Equipment needed', options: [{ label: 'None', points: 0 }, { label: 'Some', points: 1 }, { label: 'Specialist equipment', points: 2 }] },
    ],
    bands: [
      { max: 2, riskLevel: 'LOW', label: 'Low support needs' },
      { max: 5, riskLevel: 'MEDIUM', label: 'Medium support needs' },
      { max: 9, riskLevel: 'HIGH', label: 'High support needs' },
      { max: 12, riskLevel: 'CRITICAL', label: 'Very high support needs' },
    ],
  },
  MENTAL_CAPACITY: {
    type: 'MENTAL_CAPACITY',
    label: 'Mental capacity (one decision)',
    description: 'A prompt for the four capacity questions. Capacity is judged for one decision at a time and must be assessed by a suitably trained person.',
    freeForm: false,
    carePlanDomain: 'Mental health and wellbeing',
    reviewDays: { LOW: 365, MEDIUM: 180, HIGH: 90, CRITICAL: 90 },
    questions: [
      { id: 'understand', label: 'Can they understand the information about this decision?', options: [{ label: 'Able', points: 0 }, { label: 'With support', points: 1 }, { label: 'Unable', points: 2 }] },
      { id: 'retain', label: 'Can they remember it long enough to decide?', options: [{ label: 'Able', points: 0 }, { label: 'With support', points: 1 }, { label: 'Unable', points: 2 }] },
      { id: 'weigh', label: 'Can they weigh it up to reach a decision?', options: [{ label: 'Able', points: 0 }, { label: 'With support', points: 1 }, { label: 'Unable', points: 2 }] },
      { id: 'communicate', label: 'Can they tell us their decision?', options: [{ label: 'Able', points: 0 }, { label: 'With support', points: 1 }, { label: 'Unable', points: 2 }] },
    ],
    bands: [
      { max: 0, riskLevel: 'LOW', label: 'Capacity presumed for this decision' },
      { max: 3, riskLevel: 'MEDIUM', label: 'May need more support to decide' },
      { max: 8, riskLevel: 'HIGH', label: 'May lack capacity: follow the best-interests process' },
    ],
  },
  PAIN: {
    type: 'PAIN',
    label: 'Pain score',
    description: 'How much pain the person reports, from 0 (none) to 10 (worst).',
    freeForm: false,
    carePlanDomain: 'Personal care',
    reviewDays: { LOW: 30, MEDIUM: 14, HIGH: 7, CRITICAL: 3 },
    questions: [{ id: 'score', label: 'Pain score (0 to 10)', options: scale(['0 No pain', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10 Worst pain']) }],
    bands: [
      { max: 3, riskLevel: 'LOW', label: 'Mild pain' },
      { max: 6, riskLevel: 'MEDIUM', label: 'Moderate pain' },
      { max: 8, riskLevel: 'HIGH', label: 'Severe pain' },
      { max: 10, riskLevel: 'CRITICAL', label: 'Very severe pain' },
    ],
  },
  CONTINENCE: {
    type: 'CONTINENCE',
    label: 'Continence',
    description: 'Bladder and bowel needs and any skin problems that follow.',
    freeForm: false,
    carePlanDomain: 'Continence',
    reviewDays: { LOW: 90, MEDIUM: 60, HIGH: 30, CRITICAL: 30 },
    questions: [
      { id: 'bladder', label: 'Bladder', options: scale(['Continent', 'Occasional leaks', 'Frequent leaks', 'Incontinent']) },
      { id: 'bowel', label: 'Bowel', options: scale(['Continent', 'Occasional leaks', 'Frequent leaks', 'Incontinent']) },
      { id: 'toileting', label: 'Help needed to use the toilet', options: scale(['Independent', 'Needs prompting', 'Needs help']) },
      { id: 'skin', label: 'Skin problems linked to continence', options: yesNo(2) },
    ],
    bands: [
      { max: 2, riskLevel: 'LOW', label: 'Low support needs' },
      { max: 5, riskLevel: 'MEDIUM', label: 'Medium support needs' },
      { max: 8, riskLevel: 'HIGH', label: 'High support needs' },
      { max: 10, riskLevel: 'CRITICAL', label: 'Very high support needs' },
    ],
  },
  OTHER: {
    type: 'OTHER',
    label: 'Other assessment',
    description: 'Any other assessment. Choose the level yourself and write down what you found.',
    freeForm: true,
    carePlanDomain: 'Other',
    reviewDays: { LOW: null, MEDIUM: null, HIGH: null, CRITICAL: null },
    questions: [],
    bands: [],
  },
};

export interface AssessmentScore {
  score: number | null;
  riskLevel: RiskLevel | null;
  bandLabel: string | null;
  answered: Array<{ questionId: string; label: string; answer: string; points: number }>;
}

/** What is wrong with a set of answers (an option index per question). An empty list means they can be scored. */
export function assessmentAnswerProblems(definition: AssessmentDefinition, answers: Record<string, unknown>): string[] {
  if (definition.freeForm) return [];
  const problems: string[] = [];
  for (const question of definition.questions) {
    const given = answers?.[question.id];
    if (given === undefined || given === null || given === '') problems.push(`Answer "${question.label}".`);
    else if (!Number.isInteger(given) || (given as number) < 0 || (given as number) >= question.options.length) problems.push(`"${question.label}" has an answer that is not on the list.`);
  }
  return problems;
}

/** Adds up the points of the chosen options and finds the band. Call assessmentAnswerProblems first. */
export function scoreAssessment(definition: AssessmentDefinition, answers: Record<string, unknown>): AssessmentScore {
  if (definition.freeForm) return { score: null, riskLevel: null, bandLabel: null, answered: [] };
  const answered = definition.questions.map((question) => {
    const option = question.options[answers[question.id] as number];
    return { questionId: question.id, label: question.label, answer: option.label, points: option.points };
  });
  const score = answered.reduce((sum, entry) => sum + entry.points, 0);
  const band = definition.bands.find((entry) => score <= entry.max) ?? definition.bands[definition.bands.length - 1];
  return { score, riskLevel: band.riskLevel, bandLabel: band.label, answered };
}

/** When the next assessment is due after this result, or null when the type is not repeated. */
export function nextAssessmentDue(definition: AssessmentDefinition, riskLevel: RiskLevel, assessedAt: Date): Date | null {
  const days = definition.reviewDays[riskLevel];
  return days ? new Date(assessedAt.getTime() + days * DAY) : null;
}

// ── observations ─────────────────────────────────────────────────────────────
export const OBSERVATION_TYPES = ['VITALS', 'WEIGHT', 'FLUID_INTAKE', 'FOOD_INTAKE', 'BOWEL', 'MOOD', 'REPOSITIONING', 'BLOOD_GLUCOSE', 'OTHER'] as const;
export type ObservationType = (typeof OBSERVATION_TYPES)[number];

/**
 * A vitals entry is saved as one row per measurement, told apart by `unit`:
 * mmHg = blood pressure (valueNumber systolic, valueSecondary diastolic), bpm = pulse,
 * °C = temperature, % = oxygen saturation, breaths/min = breathing rate.
 */
export const VITAL_UNITS = ['mmHg', 'bpm', '°C', '%', 'breaths/min'] as const;
export type VitalUnit = (typeof VITAL_UNITS)[number];

export const VITAL_LABELS: Record<VitalUnit, string> = {
  mmHg: 'Blood pressure',
  bpm: 'Pulse',
  '°C': 'Temperature',
  '%': 'Oxygen level',
  'breaths/min': 'Breathing rate',
};

export const OBSERVATION_TYPE_LABELS: Record<ObservationType, string> = {
  VITALS: 'Vital signs',
  WEIGHT: 'Weight',
  FLUID_INTAKE: 'Fluid intake',
  FOOD_INTAKE: 'Food eaten',
  BOWEL: 'Bowel movement',
  MOOD: 'Mood',
  REPOSITIONING: 'Repositioning',
  BLOOD_GLUCOSE: 'Blood glucose',
  OTHER: 'Other observation',
};

/** The unit each type is recorded in. Vitals carry their own unit per row. */
export const OBSERVATION_UNITS: Partial<Record<ObservationType, string>> = {
  WEIGHT: 'kg',
  FLUID_INTAKE: 'ml',
  FOOD_INTAKE: '%',
  BLOOD_GLUCOSE: 'mmol/L',
  BOWEL: 'Bristol type',
  MOOD: 'score 1 to 5',
};

export const REPOSITIONING_POSITIONS = ['Left side', 'Right side', 'On back', 'Sitting in chair', 'Out of bed', 'Other'] as const;

// ── views ────────────────────────────────────────────────────────────────────
export interface CareResidentRef {
  id: string;
  reference: string;
  name: string;
  preferredName: string | null;
  careHomeId: string;
  careHomeName: string;
  roomName: string | null;
  status: string;
}

export interface CareResidentProfile extends CareResidentRef {
  dateOfBirth: string | null;
  allergies: string[];
  medicalConditions: string | null;
  mobility: string | null;
  communicationNeeds: string | null;
  lackOfCapacity: boolean;
  dolsInPlace: boolean;
  dolsExpiry: string | null;
  resuscitationStatus: string;
  keyWorkerName: string | null;
}

export interface CareReviewView {
  id: string;
  reviewedAt: string;
  reviewerName: string;
  outcome: CareReviewOutcome;
  notes: string | null;
  nextReviewAt: string | null;
  residentInvolved: boolean;
  familyInvolved: boolean;
}

/** One resident who has a kind of care plan, for the view of where each plan is used. */
export interface CarePlanUsageResident {
  planId: string;
  residentId: string;
  residentName: string;
  residentReference: string;
  status: CarePlanStatus;
  reviewDate: string | null;
  authorName: string;
}

/** A kind of care plan (an area of care and a title), and every resident it is in use for. */
export interface CarePlanUsage {
  domain: string;
  title: string;
  residentCount: number;
  residents: CarePlanUsageResident[];
}

export interface CarePlanSummary {
  id: string;
  reference: string;
  residentId: string;
  resident: CareResidentRef;
  careHomeId: string;
  domain: string;
  title: string;
  status: CarePlanStatus;
  versionNumber: number;
  startDate: string | null;
  reviewDate: string | null;
  reviewState: CareDateState;
  authorName: string;
  approvedByName: string | null;
  approvedAt: string | null;
  supersedesId: string | null;
  updatedAt: string;
}

export interface CarePlanVersionView {
  id: string;
  reference: string;
  versionNumber: number;
  status: CarePlanStatus;
  approvedAt: string | null;
  updatedAt: string;
}

export interface CarePlanDetail extends CarePlanSummary {
  summary: string | null;
  goals: string | null;
  interventions: string | null;
  risks: string | null;
  preferences: string | null;
  versions: CarePlanVersionView[];
  reviews: CareReviewView[];
  permissions: {
    canEdit: boolean;
    canSubmit: boolean;
    canApprove: boolean;
    canReview: boolean;
    canArchive: boolean;
    canNewVersion: boolean;
  };
}

export interface AssessmentSummary {
  id: string;
  residentId: string;
  resident: CareResidentRef;
  careHomeId: string;
  type: AssessmentType;
  typeLabel: string;
  assessedAt: string;
  assessorName: string;
  score: number | null;
  riskLevel: RiskLevel | null;
  bandLabel: string | null;
  outcome: string | null;
  nextDueAt: string | null;
  dueState: CareDateState;
}

export interface AssessmentDetail extends AssessmentSummary {
  answers: AssessmentScore['answered'];
  notes: string | null;
  /** Set for a HIGH or CRITICAL result: the care plan domain to put right, and whether one is already in use. */
  suggestedCarePlanDomain: CarePlanDomain | null;
  hasActivePlanForDomain: boolean;
}

export interface ObservationView {
  id: string;
  residentId: string;
  type: ObservationType;
  unit: string | null;
  recordedAt: string;
  recordedByName: string;
  valueNumber: number | null;
  valueSecondary: number | null;
  valueText: string | null;
  /** The carer's optional note on this reading. */
  note: string | null;
  /** The home's own kind of reading, when it is one. */
  categoryName: string | null;
  isFlagged: boolean;
  flagReason: string | null;
}

export interface ObservationsRecorded {
  created: ObservationView[];
  flaggedCount: number;
}

export interface ObservationSeries {
  key: string;
  type: ObservationType;
  unit: string | null;
  label: string;
  points: Array<{ recordedAt: string; valueNumber: number | null; valueSecondary: number | null; isFlagged: boolean }>;
}

export interface ResidentCareSummary {
  resident: CareResidentProfile;
  plans: CarePlanSummary[];
  /** The most recent assessment of each type. */
  latestAssessments: AssessmentSummary[];
  assessmentHistory: AssessmentSummary[];
  observations: ObservationSeries[];
  flagged: ObservationView[];
  /** Plan domains a HIGH or CRITICAL assessment points at that have no plan in use. */
  domainsNeedingPlan: CarePlanDomain[];
  permissions: { canRecord: boolean; canAuthorPlans: boolean };
}

export const OVERSIGHT_KINDS = [
  'REVIEWS_OVERDUE',
  'ASSESSMENTS_OVERDUE',
  'FLAGGED_OBSERVATIONS',
  'NO_ACTIVE_PLAN',
  'WEIGHT_LOSS',
  'HIGH_RISK_OUTSTANDING',
  'REPOSITIONING_OVERDUE',
  'PLANS_AWAITING_APPROVAL',
] as const;
export type OversightKind = (typeof OVERSIGHT_KINDS)[number];

export const OVERSIGHT_KIND_LABELS: Record<OversightKind, string> = {
  REVIEWS_OVERDUE: 'Care plan reviews overdue',
  ASSESSMENTS_OVERDUE: 'Assessments overdue',
  FLAGGED_OBSERVATIONS: 'Flagged observations (last 7 days)',
  NO_ACTIVE_PLAN: 'Residents with no care plan in use',
  WEIGHT_LOSS: 'Recent weight loss',
  HIGH_RISK_OUTSTANDING: 'High-risk results with no matching plan',
  REPOSITIONING_OVERDUE: 'Repositioning overdue',
  PLANS_AWAITING_APPROVAL: 'Care plans waiting for approval',
};

export type CareOversightCounts = Record<'reviewsOverdue' | 'assessmentsOverdue' | 'flaggedObservations' | 'residentsWithoutPlan' | 'weightLoss' | 'highRiskOutstanding' | 'repositioningOverdue' | 'plansAwaitingApproval', number>;

export interface CareOversightHome {
  careHomeId: string;
  careHomeName: string;
  residentCount: number;
  counts: CareOversightCounts;
}

export interface CareOversight {
  generatedAt: string;
  scope: { label: string; careHomeCount: number };
  totals: CareOversightCounts;
  homes: CareOversightHome[];
}

export interface CareOversightItem {
  residentId: string;
  residentReference: string;
  residentName: string;
  careHomeId: string;
  careHomeName: string;
  roomName: string | null;
  /** What needs attention, in plain words. */
  detail: string;
  /** The CP- reference or other record the item is about. */
  reference: string | null;
  dueDate: string | null;
  riskLevel: RiskLevel | null;
  /** The page that opens it. */
  link: string;
}

export interface CareStats {
  activePlans: number;
  reviewsOverdue: number;
  assessmentsOverdue: number;
  flaggedObservations: number;
  residentsWithoutPlan: number;
}

/** A kind of reading a home records beyond the built-in ones. A value outside the normal range is flagged. */
export interface ReadingCategoryView {
  id: string;
  careHomeId: string | null;
  careHomeName: string | null;
  name: string;
  unit: string | null;
  isNumeric: boolean;
  normalMin: number | null;
  normalMax: number | null;
  isActive: boolean;
}
