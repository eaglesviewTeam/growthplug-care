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
