import { CLEANING_CHECK_STATES, OUTBREAK_STATUSES, OUTBREAK_STATUS_LABELS, OUTBREAK_TYPES, OUTBREAK_TYPE_LABELS, type CleaningResult } from '@growthplug-care/shared-types';
import type { IpcAuditForm, OutbreakDialogMode, OutbreakForm } from '../interfaces/housekeeping.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const CHECK_STATE_TONES: Record<string, { tone: Tone; label: string }> = {
  SCHEDULED: { tone: 'b', label: 'To do' },
  OVERDUE: { tone: 'r', label: 'Overdue' },
  COMPLETED: { tone: 'a', label: 'Done: needs checking' },
  VERIFIED: { tone: 'g', label: 'Verified' },
};

export const CHECK_RESULT_TONES: Record<string, { tone: Tone; label: string }> = {
  PASS: { tone: 'g', label: 'Passed' },
  FAIL: { tone: 'r', label: 'Failed' },
};

export const OUTBREAK_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  SUSPECTED: { tone: 'a', label: 'Suspected' },
  CONFIRMED: { tone: 'r', label: 'Confirmed' },
  CONTAINED: { tone: 'b', label: 'Contained' },
  CLOSED: { tone: 'n', label: 'Closed' },
};

export const CHECK_VIEW_OPTIONS = [
  { value: '', label: 'Everything I can see' },
  { value: 'today', label: 'Due today' },
  { value: 'mine', label: 'Mine to do' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'COMPLETED', label: 'Waiting to be verified' },
  { value: 'FAILED', label: 'Failed' },
] as const;

/** What each view turns into in the list query. */
export const CHECK_VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  today: { today: 'true' },
  mine: { mine: 'true', status: 'SCHEDULED' },
  OVERDUE: { status: 'OVERDUE' },
  COMPLETED: { status: 'COMPLETED' },
  FAILED: { status: 'FAILED' },
};

export const CHECK_STATE_OPTIONS = CLEANING_CHECK_STATES.map((value) => ({ value, label: CHECK_STATE_TONES[value].label }));

export const RESULT_BUTTONS: Array<{ value: CleaningResult; label: string; tone: 'g' | 'r' | 'n' }> = [
  { value: 'PASS', label: '✓ Pass', tone: 'g' },
  { value: 'FAIL', label: '✕ Fail', tone: 'r' },
  { value: 'NA', label: 'N/A', tone: 'n' },
];

export const FREQUENCY_OPTIONS = [
  { value: '1', label: 'Every day' },
  { value: '7', label: 'Every week' },
  { value: '14', label: 'Every two weeks' },
  { value: '30', label: 'Every month' },
  { value: '90', label: 'Every three months' },
];

export const OUTBREAK_TYPE_OPTIONS = OUTBREAK_TYPES.map((value) => ({ value, label: OUTBREAK_TYPE_LABELS[value] }));
export const OUTBREAK_STATUS_OPTIONS = OUTBREAK_STATUSES.map((value) => ({ value, label: OUTBREAK_STATUS_LABELS[value] }));

export const EMPTY_OUTBREAK_FORM: OutbreakForm = { careHomeId: '', type: '', title: '', startedAt: '', area: '', residentsAffected: '0', staffAffected: '0', controlMeasures: '', isolationInPlace: false, leadId: '' };
export const EMPTY_IPC_AUDIT_FORM: IpcAuditForm = { careHomeId: '', area: 'Whole home', auditedAt: '', handHygieneScore: '', ppeScore: '', environmentScore: '', findings: '' };

export const OUTBREAK_DIALOG_COPY: Record<OutbreakDialogMode, { title: string; button: string; done: string; hint: string }> = {
  CONFIRMED: { title: 'Confirm the outbreak', button: 'Confirm outbreak', done: 'Outbreak confirmed.', hint: 'Once confirmed, the authority will usually need to be told. You can record that on this page.' },
  CONTAINED: { title: 'Mark as contained', button: 'Mark as contained', done: 'Outbreak marked as contained.', hint: 'Write down the control measures that brought it under control.' },
  CLOSED: { title: 'Close the outbreak', button: 'Close outbreak', done: 'Outbreak closed.', hint: 'Closing needs closure notes and the lessons learned. A suspected outbreak that is ruled out only needs the notes.' },
  AUTHORITY: { title: 'Record the report to the authority', button: 'Save', done: 'Report recorded.', hint: 'For example the local health protection team.' },
};

export const IPC_SCORE_LOW = 80;
