// The medication administration record (MAR): what was due, and what was done about it.

export const DOSE_OUTCOMES = ['GIVEN', 'REFUSED', 'NOT_GIVEN'] as const;
export type DoseOutcome = (typeof DOSE_OUTCOMES)[number];

export const DOSE_OUTCOME_LABELS: Record<DoseOutcome, string> = {
  GIVEN: 'Given',
  REFUSED: 'Refused',
  NOT_GIVEN: 'Not given',
};

/** What a due dose looks like to the carer. MISSED is worked out from the clock; it is never typed in. */
export type DoseStatus = 'UPCOMING' | 'DUE' | 'LATE' | 'MISSED' | 'GIVEN' | 'REFUSED' | 'NOT_GIVEN';

export const DOSE_STATUS_LABELS: Record<DoseStatus, string> = {
  UPCOMING: 'Not yet due',
  DUE: 'Due now',
  LATE: 'Late',
  MISSED: 'Missed',
  GIVEN: 'Given',
  REFUSED: 'Refused',
  NOT_GIVEN: 'Not given',
};

/** Fixed reasons, so refusals and gaps can be counted. OTHER needs a written note. */
export const DOSE_REASONS = ['ASLEEP', 'IN_HOSPITAL', 'OUT_OF_HOME', 'UNAVAILABLE', 'NAUSEA', 'SWALLOWING', 'DOES_NOT_WANT', 'OTHER'] as const;
export type DoseReason = (typeof DOSE_REASONS)[number];

export const DOSE_REASON_LABELS: Record<DoseReason, string> = {
  ASLEEP: 'Asleep',
  IN_HOSPITAL: 'In hospital',
  OUT_OF_HOME: 'Out of the home',
  UNAVAILABLE: 'Medicine not available',
  NAUSEA: 'Feeling sick',
  SWALLOWING: 'Difficulty swallowing',
  DOES_NOT_WANT: 'Does not want it',
  OTHER: 'Something else (write a note)',
};

/** The usual limits. Each medicine can set its own. */
export const DEFAULT_DOSE_WINDOW = { beforeMinutes: 60, afterMinutes: 60, missedAfterMinutes: 240 } as const;

/** Refusals in a row before a manager is told. */
export const REPEATED_REFUSAL_LIMIT = 3;

export interface MedicationScheduleView {
  id: string;
  medicationId: string;
  medicationName: string;
  dose: string | null;
  residentId: string;
  residentName: string;
  careHomeId: string;
  times: string[];
  isAsNeeded: boolean;
  minGapMinutes: number | null;
  maxPerDay: number | null;
  requiresWitness: boolean;
  beforeMinutes: number;
  afterMinutes: number;
  missedAfterMinutes: number;
  startsOn: string | null;
  endsOn: string | null;
  isActive: boolean;
}

/** One entry in the record. Entries are never changed; a correction is a new entry pointing at the old one. */
export interface DoseRecordView {
  id: string;
  outcome: DoseOutcome;
  reason: DoseReason | null;
  note: string | null;
  doseGiven: string | null;
  effect: string | null;
  dueAt: string | null;
  recordedAt: string;
  recordedById: string;
  recordedByName: string;
  witnessName: string | null;
  isLate: boolean;
  isLateEntry: boolean;
  correctsId: string | null;
  correctionReason: string | null;
  /** True when a newer entry has corrected this one. */
  isSuperseded: boolean;
}

/** One dose that is due, with what has been done about it. */
export interface DueDose {
  /** scheduleId plus the due time; stable for the slot. */
  key: string;
  scheduleId: string;
  medicationId: string;
  medicationName: string;
  dose: string | null;
  route: string | null;
  residentId: string;
  residentName: string;
  careHomeId: string;
  dueAt: string;
  status: DoseStatus;
  requiresWitness: boolean;
  record: DoseRecordView | null;
}

export interface MedicationDueResponse {
  date: string;
  timezone: string;
  doses: DueDose[];
  asNeeded: MedicationScheduleView[];
  permissions: { canRecord: boolean; canWitness: boolean; canConfigure: boolean };
}

/** A resident's chart: days across, the times of day down. */
export interface MedicationChart {
  residentId: string;
  residentName: string;
  from: string;
  to: string;
  timezone: string;
  doses: DueDose[];
  asNeededRecords: (DoseRecordView & { medicationName: string })[];
}

/** A note that a GP reviewed a resident's medicine list, written by staff. */
export interface MedicationGpReviewView {
  id: string;
  residentId: string;
  reviewedOn: string;
  gpName: string;
  note: string | null;
  recordedByName: string;
  recordedAt: string;
}

/** The sentence shown for a review, such as "GP reviewed this list on 3 March 2027 (Dr Patel)". */
export function describeGpReview(review: Pick<MedicationGpReviewView, 'reviewedOn' | 'gpName'>): string {
  const date = new Date(`${review.reviewedOn}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `GP reviewed this list on ${date} (${review.gpName})`;
}
