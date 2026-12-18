export const CONTINUITY_PLAN_TYPES = ['EMERGENCY', 'BUSINESS_CONTINUITY', 'EVACUATION', 'PANDEMIC', 'UTILITY_FAILURE', 'OTHER'] as const;
export type ContinuityPlanType = (typeof CONTINUITY_PLAN_TYPES)[number];

export const CONTINUITY_PLAN_TYPE_LABELS: Record<ContinuityPlanType, string> = {
  EMERGENCY: 'Emergency plan',
  BUSINESS_CONTINUITY: 'Business continuity plan',
  EVACUATION: 'Evacuation plan',
  PANDEMIC: 'Pandemic or outbreak plan',
  UTILITY_FAILURE: 'Power, water or heating failure',
  OTHER: 'Other plan',
};

export const CONTINUITY_PLAN_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export type ContinuityPlanStatus = (typeof CONTINUITY_PLAN_STATUSES)[number];

export const PREPAREDNESS_CHECK_TYPES = [
  'FIRE_DRILL',
  'EVACUATION_DRILL',
  'GENERATOR_TEST',
  'EMERGENCY_LIGHTING',
  'CONTACT_LIST',
  'EMERGENCY_EQUIPMENT',
  'PLAN_EXERCISE',
  'OTHER',
] as const;
export type PreparednessCheckType = (typeof PREPAREDNESS_CHECK_TYPES)[number];

export const PREPAREDNESS_CHECK_TYPE_LABELS: Record<PreparednessCheckType, string> = {
  FIRE_DRILL: 'Fire drill',
  EVACUATION_DRILL: 'Evacuation drill',
  GENERATOR_TEST: 'Generator test',
  EMERGENCY_LIGHTING: 'Emergency lighting test',
  CONTACT_LIST: 'Emergency contact list check',
  EMERGENCY_EQUIPMENT: 'Emergency equipment check',
  PLAN_EXERCISE: 'Plan exercise',
  OTHER: 'Other check',
};

/** How often each kind of check usually happens, used to suggest a frequency when one is created. */
export const PREPAREDNESS_DEFAULT_FREQUENCY_DAYS: Record<PreparednessCheckType, number> = {
  FIRE_DRILL: 180,
  EVACUATION_DRILL: 180,
  GENERATOR_TEST: 30,
  EMERGENCY_LIGHTING: 30,
  CONTACT_LIST: 90,
  EMERGENCY_EQUIPMENT: 30,
  PLAN_EXERCISE: 365,
  OTHER: 90,
};

export const CHECK_OUTCOMES = ['PASS', 'FAIL'] as const;
export type CheckOutcome = (typeof CHECK_OUTCOMES)[number];

/** NOT_SET: no date. NEVER: an active plan that has not been tested. */
export type ContinuityDueState = 'NOT_SET' | 'NEVER' | 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE';

export interface ContinuityContactView {
  id: string;
  name: string;
  role: string | null;
  phone: string;
  email: string | null;
  priority: number;
}

export interface ContinuityPlanSummary {
  id: string;
  reference: string;
  type: ContinuityPlanType;
  title: string;
  /** Null means the plan applies to the whole organisation. */
  careHomeId: string | null;
  careHomeName: string | null;
  ownerId: string;
  ownerName: string;
  status: ContinuityPlanStatus;
  versionNumber: number;
  lastTestedAt: string | null;
  nextTestDue: string | null;
  reviewDate: string | null;
  testState: ContinuityDueState;
  reviewState: ContinuityDueState;
}

export interface ContinuityPlanVersionView {
  id: string;
  reference: string;
  versionNumber: number;
  status: ContinuityPlanStatus;
  updatedAt: string;
}

export interface ContinuityPlanDetail extends ContinuityPlanSummary {
  scenario: string | null;
  content: string | null;
  contacts: ContinuityContactView[];
  versions: ContinuityPlanVersionView[];
  createdByName: string | null;
  permissions: {
    canEdit: boolean;
    canEditContacts: boolean;
    canApprove: boolean;
    /** Why approval is not available to this person, when it is not. */
    approveBlockedReason: string | null;
    canCreateVersion: boolean;
    canArchive: boolean;
    canExercise: boolean;
  };
}

export interface PreparednessCheckSummary {
  id: string;
  careHomeId: string;
  careHomeName: string;
  checkType: PreparednessCheckType;
  title: string;
  frequencyDays: number;
  /** What to do during the drill or test, one step per line. */
  steps: string | null;
  nextDueAt: string;
  lastCompletedAt: string | null;
  lastOutcome: CheckOutcome | null;
  assigneeId: string | null;
  assigneeName: string | null;
  isActive: boolean;
  state: ContinuityDueState;
}

export interface PreparednessRecordView {
  id: string;
  performedAt: string;
  performedByName: string;
  outcome: CheckOutcome;
  notes: string | null;
  issues: string | null;
  participants: number | null;
  /** Who took part and who was expected but did not. Empty for records made before names were kept. */
  attended: DrillPerson[];
  absent: DrillPerson[];
}

export interface DrillPerson {
  id: string;
  name: string;
  jobTitle: string | null;
}

/** A drill whose latest recorded session was missed by some of the staff expected at it. */
export interface MissedDrillRow {
  checkId: string;
  title: string;
  careHomeId: string;
  careHomeName: string;
  performedAt: string;
  attendedCount: number;
  absent: DrillPerson[];
}

export interface PreparednessCheckDetail extends PreparednessCheckSummary {
  records: PreparednessRecordView[];
  permissions: { canRecord: boolean; canEdit: boolean };
}

export interface ContinuityStats {
  activePlans: number;
  checksOverdue: number;
  plansNeverTested: number;
  reviewsDue: number;
}

export interface ContinuityOverview extends ContinuityStats {
  checksDueSoon: number;
  lastDrillAt: string | null;
  lastDrillOutcome: CheckOutcome | null;
}

export interface EmergencyPlanView {
  id: string;
  reference: string;
  type: ContinuityPlanType;
  title: string;
  versionNumber: number;
  scenario: string | null;
  content: string | null;
  appliesTo: 'HOME' | 'ORGANISATION';
  contacts: ContinuityContactView[];
}

/** One printable page per home: the active plans and the people to ring, in priority order. */
export interface EmergencyView {
  careHomeId: string;
  careHomeName: string;
  generatedAt: string;
  plans: EmergencyPlanView[];
  /** Every plan's contacts, most urgent first, with repeats removed. */
  priorityContacts: ContinuityContactView[];
}
