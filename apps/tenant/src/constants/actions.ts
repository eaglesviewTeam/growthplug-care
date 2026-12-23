import type { ActionDialogMode } from '../interfaces/action.interface';

export interface ActionDialogCopy {
  title: string;
  label: string;
  button: string;
  tone: 'primary' | 'danger' | '';
  /** True when the person must write something before they can continue. */
  required: boolean;
  done: string;
}

export const ACTION_DIALOG_COPY: Record<ActionDialogMode, ActionDialogCopy> = {
  assign: { title: 'Assign this action', label: '', button: 'Assign', tone: 'primary', required: false, done: 'Action assigned.' },
  progress: { title: 'Record progress', label: 'What has been done?', button: 'Save progress', tone: 'primary', required: true, done: 'Progress recorded.' },
  submit: { title: 'Submit for verification', label: 'What was done to put this right?', button: 'Submit', tone: 'primary', required: true, done: 'Submitted for verification.' },
  verify: { title: 'Verify this action', label: 'Comment (optional)', button: 'Verify', tone: 'primary', required: false, done: 'Action verified.' },
  reject: { title: 'Send back for correction', label: 'What still needs to be done?', button: 'Send back', tone: 'danger', required: true, done: 'Sent back to the owner.' },
  close: { title: 'Close this action', label: 'Closing comment (optional)', button: 'Close action', tone: 'primary', required: false, done: 'Action closed.' },
  reopen: { title: 'Reopen this action', label: 'Why is it being reopened?', button: 'Reopen', tone: 'danger', required: true, done: 'Action reopened.' },
  cancel: { title: 'Cancel this action', label: 'Why is it being cancelled?', button: 'Cancel the action', tone: 'danger', required: true, done: 'Action cancelled.' },
};

export const ACTION_VIEW_OPTIONS = [
  { value: '', label: 'All actions I can see' },
  { value: 'mine', label: 'Mine to do or manage' },
  { value: 'open', label: 'Still open' },
  { value: 'unassigned', label: 'Waiting for an owner' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'dueToday', label: 'Due today' },
  { value: 'verification', label: 'Waiting for verification' },
] as const;

/** The query each view in the list turns into. */
export const ACTION_VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  mine: { mine: 'true' },
  open: { open: 'true' },
  unassigned: { unassigned: 'true' },
  overdue: { overdue: 'true' },
  dueToday: { dueToday: 'true' },
  verification: { status: 'SUBMITTED' },
};

/** The shared description of what the Action Center holds. */
export const ACTION_CENTER_SUBTITLE = 'Gaps found by CQC assessments, compliance reviews, audits, inspections, incidents, complaints and regulatory breaches, and what is being done about each. A finished action is verified by someone else before it closes.';

/** Wording for each Action Center tab, so they share one list. */
export const ACTION_LIST_COPY: Record<'ALL' | 'INSPECTION' | 'AUDIT' | 'FEEDBACK', { title: string; empty: string }> = {
  ALL: { title: 'All actions', empty: 'Actions appear here when an inspection, audit or piece of feedback finds something to put right.' },
  INSPECTION: { title: 'Inspection actions', empty: 'Actions raised from inspections, CQC assessments, compliance reviews and regulatory breaches appear here.' },
  AUDIT: { title: 'Audit actions', empty: 'Actions raised from audit findings appear here.' },
  FEEDBACK: { title: 'Feedback actions', empty: 'Actions raised from complaints, incidents and safeguarding appear here.' },
};

/** The list choice that switches the reference field to typing. */
export const ACTION_REFERENCE_NOT_LISTED = '__not-listed__';

/** The kinds of source that name a report, mock inspection, audit or notice, so the panel asks for its reference. */
export const ACTION_SOURCES_WITH_REFERENCE = ['INSPECTION', 'CQC_ASSESSMENT', 'AUDIT_FINDING', 'REGULATORY_BREACH'] as const;
