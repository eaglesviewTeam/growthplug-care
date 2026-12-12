export const CARE_FORM_AUDIENCES = ['RESIDENT', 'STAFF'] as const;
export type CareFormAudience = (typeof CARE_FORM_AUDIENCES)[number];
export const CARE_FORM_AUDIENCE_LABELS: Record<CareFormAudience, string> = {
  RESIDENT: 'Forms for residents: filled in by staff about a resident',
  STAFF: 'Forms for staff: filled in by staff about themselves or by other staff for them',
};

export const CARE_FORM_FREQUENCIES = ['ONCE', 'DAILY', 'TWICE_DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] as const;
export type CareFormFrequency = (typeof CARE_FORM_FREQUENCIES)[number];
export const CARE_FORM_FREQUENCY_LABELS: Record<CareFormFrequency, string> = {
  ONCE: 'Once',
  DAILY: 'Daily',
  TWICE_DAILY: 'Twice a day',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Every three months',
  YEARLY: 'Yearly',
};

export interface CareFormAssignmentView {
  id: string;
  careHomeId: string | null;
  careHomeName: string | null;
  formKey: string;
  formName: string;
  audience: CareFormAudience;
  residentId: string | null;
  residentName: string | null;
  staffUserId: string | null;
  staffName: string | null;
  frequency: CareFormFrequency;
  startsOn: string | null;
  endsOn: string | null;
  isActive: boolean;
  /** True when this is for one person and so replaces the entry that covers everyone. */
  overridesEveryone: boolean;
  updatedAt: string;
}

export interface CareFormAssignmentHistoryEntry {
  action: string;
  byName: string | null;
  at: string;
}
