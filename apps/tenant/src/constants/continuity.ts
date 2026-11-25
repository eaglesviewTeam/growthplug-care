import {
  CHECK_OUTCOMES,
  CONTINUITY_PLAN_STATUSES,
  CONTINUITY_PLAN_TYPES,
  CONTINUITY_PLAN_TYPE_LABELS,
  PREPAREDNESS_CHECK_TYPES,
  PREPAREDNESS_CHECK_TYPE_LABELS,
} from '@growthplug-care/shared-types';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const PLAN_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'a', label: 'Draft: not yet approved' },
  ACTIVE: { tone: 'g', label: 'Live' },
  ARCHIVED: { tone: 'n', label: 'Archived' },
};

/** Words as well as colour, so the state is clear without seeing the colour. */
export const DUE_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  NOT_SET: { tone: 'n', label: 'No date set' },
  NEVER: { tone: 'r', label: 'Never tested' },
  ON_TRACK: { tone: 'g', label: 'On track' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
};

export const CHECK_OUTCOME_TONES: Record<string, { tone: Tone; label: string }> = {
  PASS: { tone: 'g', label: 'Passed' },
  FAIL: { tone: 'r', label: 'Failed' },
};

export const PLAN_TYPE_OPTIONS = CONTINUITY_PLAN_TYPES.map((value) => ({ value, label: CONTINUITY_PLAN_TYPE_LABELS[value] }));
export const PLAN_STATUS_OPTIONS = CONTINUITY_PLAN_STATUSES.map((value) => ({ value, label: PLAN_STATUS_TONES[value].label }));
export const CHECK_TYPE_OPTIONS = PREPAREDNESS_CHECK_TYPES.map((value) => ({ value, label: PREPAREDNESS_CHECK_TYPE_LABELS[value] }));
export const CHECK_OUTCOME_OPTIONS = CHECK_OUTCOMES.map((value) => ({ value, label: value === 'PASS' ? 'It went well' : 'There were problems' }));

export const CHECK_STATE_OPTIONS = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'DUE_SOON', label: 'Due in the next week' },
  { value: 'ON_TRACK', label: 'On track' },
];

export const PLAN_FOCUS_OPTIONS = [
  { value: 'testDue', label: 'Needs testing' },
  { value: 'reviewDue', label: 'Needs reviewing' },
];

export const WHOLE_ORGANISATION = 'ORGANISATION';
