import { COMMUNICATION_CHANNELS, COMPLAINT_CATEGORIES, COMPLAINT_OUTCOMES, COMPLAINT_STATUSES, COMPLAINT_STATUS_LABELS } from '@growthplug-care/shared-types';
import type { ComplaintStepForm, ComplaintStepMode } from '../interfaces/complaint.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const COMPLAINT_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  RECEIVED: { tone: 'r', label: 'Received: needs acknowledging' },
  ACKNOWLEDGED: { tone: 'b', label: 'Acknowledged' },
  ASSIGNED: { tone: 'b', label: 'Assigned' },
  INVESTIGATION: { tone: 'a', label: 'Being investigated' },
  RESPONSE: { tone: 'a', label: 'Response sent' },
  RESOLVED: { tone: 'g', label: 'Resolved' },
  CLOSED: { tone: 'n', label: 'Closed' },
};

/** Words as well as colour, so the state is clear without seeing the colour. */
export const DEADLINE_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  ON_TRACK: { tone: 'g', label: 'On track' },
  DUE_SOON: { tone: 'a', label: 'Due soon' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
  MET: { tone: 'n', label: 'Deadlines met' },
};

export const OUTCOME_LABELS: Record<string, string> = {
  UPHELD: 'Upheld',
  PARTIALLY_UPHELD: 'Partly upheld',
  NOT_UPHELD: 'Not upheld',
  WITHDRAWN: 'Withdrawn',
};

export const COMPLAINT_STATUS_OPTIONS = COMPLAINT_STATUSES.map((value) => ({ value, label: COMPLAINT_STATUS_LABELS[value] }));
export const COMPLAINT_CATEGORY_OPTIONS = COMPLAINT_CATEGORIES.map((value) => ({ value, label: value }));
export const COMPLAINT_OUTCOME_OPTIONS = COMPLAINT_OUTCOMES.map((value) => ({ value, label: OUTCOME_LABELS[value] }));
export const COMMUNICATION_CHANNEL_OPTIONS = COMMUNICATION_CHANNELS.map((value) => ({ value, label: value }));
export const COMMUNICATION_DIRECTION_OPTIONS = [
  { value: 'INBOUND', label: 'From the complainant' },
  { value: 'OUTBOUND', label: 'To the complainant' },
];
export const COMPLAINT_DEADLINE_OPTIONS = [
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'DUE_SOON', label: 'Due soon' },
];

export const SATISFACTION_LABELS: Record<number, string> = { 1: 'Very unhappy', 2: 'Unhappy', 3: 'Neutral', 4: 'Happy', 5: 'Very happy' };

export const EMPTY_STEP_FORM: ComplaintStepForm = { text: '', secondText: '', channel: 'Phone', direction: 'OUTBOUND', when: '', handlerId: '', outcome: '' };

export interface StepCopy {
  title: string;
  button: string;
  done: string;
  tone: 'primary' | 'danger';
  /** What the main text box asks, or empty when the step has none. */
  textLabel: string;
  textRequired: boolean;
  secondLabel?: string;
}

export const STEP_COPY: Record<ComplaintStepMode, StepCopy> = {
  acknowledge: { title: 'Acknowledge this complaint', button: 'Record acknowledgement', done: 'Acknowledgement recorded.', tone: 'primary', textLabel: 'How was the complainant told? (optional)', textRequired: false },
  assign: { title: 'Choose who handles this complaint', button: 'Assign', done: 'Handler assigned.', tone: 'primary', textLabel: '', textRequired: false },
  investigate: { title: 'Start the investigation', button: 'Start investigation', done: 'Investigation started.', tone: 'primary', textLabel: 'First notes (optional)', textRequired: false },
  respond: { title: 'Record the written response', button: 'Record response', done: 'Response recorded.', tone: 'primary', textLabel: 'What did the investigation find?', textRequired: true, secondLabel: 'What did you tell the complainant?' },
  resolve: { title: 'Resolve this complaint', button: 'Mark as resolved', done: 'Complaint resolved.', tone: 'primary', textLabel: 'How was it put right?', textRequired: true },
  close: { title: 'Close this complaint', button: 'Close complaint', done: 'Complaint closed.', tone: 'primary', textLabel: 'Closing comment (optional)', textRequired: false },
  reopen: { title: 'Reopen this complaint', button: 'Reopen', done: 'Complaint reopened.', tone: 'danger', textLabel: 'Why is it being reopened?', textRequired: true },
  communication: { title: 'Record a conversation or letter', button: 'Save to the log', done: 'Added to the communication log.', tone: 'primary', textLabel: 'What was said or sent?', textRequired: true },
};
