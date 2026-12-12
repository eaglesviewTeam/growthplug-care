export const MEDICATION_ERROR_KINDS = ['WRONG_DOSE', 'WRONG_MEDICINE', 'WRONG_RESIDENT', 'WRONG_TIME', 'WRONG_ROUTE', 'OMITTED', 'STOCK_PROBLEM', 'OTHER'] as const;
export type MedicationErrorKind = (typeof MEDICATION_ERROR_KINDS)[number];
export const MEDICATION_ERROR_KIND_LABELS: Record<MedicationErrorKind, string> = {
  WRONG_DOSE: 'Wrong dose',
  WRONG_MEDICINE: 'Wrong medicine',
  WRONG_RESIDENT: 'Given to the wrong resident',
  WRONG_TIME: 'Given at the wrong time',
  WRONG_ROUTE: 'Wrong route',
  OMITTED: 'Dose left out',
  STOCK_PROBLEM: 'Stock problem',
  OTHER: 'Something else',
};

export const MEDICATION_ERROR_SEVERITIES = ['NO_HARM', 'LOW', 'MODERATE', 'SEVERE'] as const;
export type MedicationErrorSeverity = (typeof MEDICATION_ERROR_SEVERITIES)[number];
export const MEDICATION_ERROR_SEVERITY_LABELS: Record<MedicationErrorSeverity, string> = { NO_HARM: 'No harm', LOW: 'Minor harm', MODERATE: 'Moderate harm', SEVERE: 'Severe harm' };

export const MEDICATION_ERROR_STATUSES = ['OPEN', 'REVIEWED'] as const;
export type MedicationErrorStatus = (typeof MEDICATION_ERROR_STATUSES)[number];
export const MEDICATION_ERROR_STATUS_LABELS: Record<MedicationErrorStatus, string> = { OPEN: 'Waiting for review', REVIEWED: 'Reviewed' };

/** A GP review older than this many months is shown as due. */
export const GP_REVIEW_DUE_MONTHS = 12;

export interface MedicationErrorView {
  id: string;
  careHomeId: string;
  residentId: string | null;
  residentName: string | null;
  medicationName: string | null;
  kind: MedicationErrorKind;
  severity: MedicationErrorSeverity;
  occurredAt: string;
  description: string;
  actionTaken: string | null;
  status: MedicationErrorStatus;
  reportedByName: string;
  reviewedByName: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
}

/** One resident's last GP review of their medicine list, and whether another is due. */
export interface GpReviewOverviewRow {
  residentId: string;
  residentName: string;
  careHomeId: string;
  lastReviewedOn: string | null;
  gpName: string | null;
  isDue: boolean;
}
