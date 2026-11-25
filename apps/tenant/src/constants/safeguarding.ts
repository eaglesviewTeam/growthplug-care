import { SAFEGUARDING_CONCERN_CATEGORIES, SAFEGUARDING_REFERRAL_STATUSES, SAFEGUARDING_STATUSES, type SafeguardingStatus } from '@growthplug-care/shared-types';
import type { Tone } from '@growthplug-care/shared-ui';

export const SAFEGUARDING_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  RAISED: { tone: 'r', label: 'Raised' },
  ASSESSMENT: { tone: 'a', label: 'Assessment' },
  INVESTIGATION: { tone: 'b', label: 'Investigation' },
  FOLLOW_UP: { tone: 'b', label: 'Follow-up' },
  CLOSED: { tone: 'g', label: 'Closed' },
};

export const SAFEGUARDING_REFERRAL_TONES: Record<string, { tone: Tone; label: string }> = {
  NOT_REQUIRED: { tone: 'n', label: 'No referral needed' },
  PENDING: { tone: 'a', label: 'Referral to be made' },
  REFERRED: { tone: 'b', label: 'Referred' },
  ACKNOWLEDGED: { tone: 'b', label: 'Referral acknowledged' },
  OUTCOME_RECEIVED: { tone: 'g', label: 'Outcome received' },
};

export const SAFEGUARDING_STATUS_OPTIONS = SAFEGUARDING_STATUSES.map((value) => ({ value, label: SAFEGUARDING_STATUS_TONES[value].label }));
export const SAFEGUARDING_REFERRAL_OPTIONS = SAFEGUARDING_REFERRAL_STATUSES.map((value) => ({ value, label: SAFEGUARDING_REFERRAL_TONES[value].label }));
export const SAFEGUARDING_CATEGORY_OPTIONS = SAFEGUARDING_CONCERN_CATEGORIES.map((value) => ({ value, label: value }));

/** What each next step is called on its button, and what the person is asked to write. */
export const SAFEGUARDING_TRANSITION_COPY: Record<SafeguardingStatus, { button: string; label: string; required: boolean }> = {
  RAISED: { button: 'Return to raised', label: 'Note (optional)', required: false },
  ASSESSMENT: { button: 'Start the assessment', label: 'Note (optional)', required: false },
  INVESTIGATION: { button: 'Start the investigation', label: 'Note (optional)', required: false },
  FOLLOW_UP: { button: 'Move to follow-up', label: 'Note (optional)', required: false },
  CLOSED: { button: 'Close the case', label: 'Closing comments', required: true },
};

export const SAFEGUARDING_VIEW_OPTIONS = [
  { value: '', label: 'All cases I can see' },
  { value: 'mine', label: 'Mine to lead' },
  { value: 'unassigned', label: 'Waiting for a lead' },
  { value: 'reviewDue', label: 'Review due' },
] as const;

/** The query each view in the list turns into. */
export const SAFEGUARDING_VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  mine: { mine: 'true' },
  unassigned: { unassigned: 'true' },
  reviewDue: { reviewDue: 'true' },
};

export const SAFEGUARDING_ACTION_NOTICE = 'This action can be seen by people who cannot open the case. Do not put names or details of the concern in it.';

/** The written sections of a case, and the stages in which each can be filled in. */
export const SAFEGUARDING_SECTIONS = [
  { field: 'riskAssessment', title: 'Risk assessment', hint: 'What is the risk to the person, and how likely is it to happen again?', stages: ['ASSESSMENT', 'INVESTIGATION', 'FOLLOW_UP'] },
  { field: 'investigationNotes', title: 'Investigation', hint: 'What was found out, who was spoken to, and what it shows.', stages: ['INVESTIGATION', 'FOLLOW_UP'] },
  { field: 'followUpActions', title: 'Follow-up', hint: 'What will be done to keep the person safe from now on.', stages: ['INVESTIGATION', 'FOLLOW_UP'] },
] as const;
export type SafeguardingSectionField = (typeof SAFEGUARDING_SECTIONS)[number]['field'];
