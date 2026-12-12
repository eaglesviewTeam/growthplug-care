/** The checks made on a person before and as they start work. */
export const STAFF_CHECK_TYPES = ['IDENTITY', 'RIGHT_TO_WORK', 'DBS', 'REFERENCES', 'EMPLOYMENT_HISTORY', 'QUALIFICATIONS', 'HEALTH_DECLARATION'] as const;
export type StaffCheckType = (typeof STAFF_CHECK_TYPES)[number];
export const STAFF_CHECK_LABELS: Record<StaffCheckType, string> = {
  IDENTITY: 'Proof of identity',
  RIGHT_TO_WORK: 'Right to work',
  DBS: 'DBS check',
  REFERENCES: 'References',
  EMPLOYMENT_HISTORY: 'Employment history',
  QUALIFICATIONS: 'Qualifications seen',
  HEALTH_DECLARATION: 'Health declaration',
};

export const STAFF_CHECK_STATUSES = ['REQUESTED', 'CLEARED', 'ISSUE'] as const;
export type StaffCheckStatus = (typeof STAFF_CHECK_STATUSES)[number];
export const STAFF_CHECK_STATUS_LABELS: Record<StaffCheckStatus | 'NOT_STARTED' | 'EXPIRED', string> = {
  NOT_STARTED: 'Not started',
  REQUESTED: 'Requested',
  CLEARED: 'Cleared',
  ISSUE: 'Issue found',
  EXPIRED: 'Out of date',
};

export interface StaffCheckView {
  checkType: StaffCheckType;
  status: StaffCheckStatus | 'NOT_STARTED' | 'EXPIRED';
  completedOn: string | null;
  expiresOn: string | null;
  reference: string | null;
  note: string | null;
}

/** One person with the state of each check. */
export interface StaffCheckRow {
  userId: string;
  name: string;
  jobTitle: string | null;
  checks: StaffCheckView[];
  clearedCount: number;
}
