import {
  RISK_LEVELS,
  WORK_ORDER_PRIORITY_LABELS,
  WORK_ORDER_STATUSES,
  WORK_ORDER_STATUS_LABELS,
  WORK_ORDER_TYPES,
  WORK_ORDER_TYPE_LABELS,
} from '@growthplug-care/shared-types';
import type { ReportFaultForm, ScheduleFormValues, WorkOrderDialogForm, WorkOrderDialogMode } from '../interfaces/maintenance.interface';

type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export const WORK_ORDER_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  REPORTED: { tone: 'r', label: 'Reported: needs assigning' },
  ASSIGNED: { tone: 'b', label: WORK_ORDER_STATUS_LABELS.ASSIGNED },
  IN_PROGRESS: { tone: 'a', label: WORK_ORDER_STATUS_LABELS.IN_PROGRESS },
  AWAITING_PARTS: { tone: 'a', label: WORK_ORDER_STATUS_LABELS.AWAITING_PARTS },
  COMPLETED: { tone: 'b', label: 'Completed: needs checking' },
  VERIFIED: { tone: 'g', label: WORK_ORDER_STATUS_LABELS.VERIFIED },
  CANCELLED: { tone: 'n', label: WORK_ORDER_STATUS_LABELS.CANCELLED },
};

/** The priority is spelled out, not only coloured. */
export const WORK_ORDER_PRIORITY_TONES: Record<string, { tone: Tone; label: string }> = {
  LOW: { tone: 'g', label: WORK_ORDER_PRIORITY_LABELS.LOW },
  MEDIUM: { tone: 'b', label: WORK_ORDER_PRIORITY_LABELS.MEDIUM },
  HIGH: { tone: 'a', label: WORK_ORDER_PRIORITY_LABELS.HIGH },
  CRITICAL: { tone: 'r', label: WORK_ORDER_PRIORITY_LABELS.CRITICAL },
};

export const WORK_ORDER_STATUS_OPTIONS = WORK_ORDER_STATUSES.map((value) => ({ value, label: WORK_ORDER_STATUS_LABELS[value] }));
export const WORK_ORDER_TYPE_OPTIONS = WORK_ORDER_TYPES.map((value) => ({ value, label: WORK_ORDER_TYPE_LABELS[value] }));
export const WORK_ORDER_PRIORITY_OPTIONS = RISK_LEVELS.map((value) => ({ value, label: WORK_ORDER_PRIORITY_LABELS[value] }));

/** How urgent each choice is, in the words staff use when reporting a fault. */
export const FAULT_PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low: can wait a few weeks' },
  { value: 'MEDIUM', label: 'Medium: needs fixing in the next couple of weeks' },
  { value: 'HIGH', label: 'High: affects residents or staff, fix within days' },
  { value: 'CRITICAL', label: 'Urgent: unsafe, fix today' },
];

export const WORK_ORDER_VIEW_OPTIONS = [
  { value: '', label: 'All jobs I can see' },
  { value: 'mine', label: 'Mine to do' },
  { value: 'open', label: 'Still open' },
  { value: 'unassigned', label: 'Waiting to be assigned' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'urgent', label: 'High or urgent, still open' },
  { value: 'verification', label: 'Waiting to be checked' },
] as const;

/** The query each view turns into. */
export const WORK_ORDER_VIEW_QUERIES: Record<string, Record<string, string>> = {
  '': {},
  mine: { mine: 'true' },
  open: { open: 'true' },
  unassigned: { unassigned: 'true' },
  overdue: { overdue: 'true' },
  urgent: { urgent: 'true' },
  verification: { awaitingVerification: 'true' },
};

export const EMPTY_REPORT_FORM: ReportFaultForm = { careHomeId: '', assetId: '', title: '', location: '', description: '', priority: 'MEDIUM' };

export const EMPTY_DIALOG_FORM: WorkOrderDialogForm = { assigneeId: '', dueDate: '', text: '', labourHours: '', cost: '', returnAssetToService: false };

export const DIALOG_COPY: Record<WorkOrderDialogMode, { title: string; textLabel: string; textRequired: boolean; button: string; tone: 'primary' | 'danger'; done: string }> = {
  assign: { title: 'Assign this job', textLabel: '', textRequired: false, button: 'Assign', tone: 'primary', done: 'Job assigned.' },
  hold: { title: 'Waiting for parts', textLabel: 'What is it waiting for?', textRequired: true, button: 'Put on hold', tone: 'primary', done: 'Job put on hold.' },
  complete: { title: 'Complete this job', textLabel: 'What was done?', textRequired: true, button: 'Complete job', tone: 'primary', done: 'Job completed.' },
  verify: { title: 'Check this job', textLabel: 'Comment (optional)', textRequired: false, button: 'Sign off', tone: 'primary', done: 'Job checked and signed off.' },
  reopen: { title: 'Send back', textLabel: 'What still needs doing?', textRequired: true, button: 'Send back', tone: 'danger', done: 'Job sent back.' },
  cancel: { title: 'Cancel this job', textLabel: 'Why is it being cancelled?', textRequired: true, button: 'Cancel the job', tone: 'danger', done: 'Job cancelled.' },
};

export const FREQUENCY_OPTIONS = [
  { value: '1', label: 'Every day' },
  { value: '7', label: 'Every week' },
  { value: '14', label: 'Every 2 weeks' },
  { value: '30', label: 'Every month' },
  { value: '90', label: 'Every 3 months' },
  { value: '180', label: 'Every 6 months' },
  { value: '365', label: 'Every year' },
];

export const EMPTY_SCHEDULE_FORM: ScheduleFormValues = { careHomeId: '', assetId: '', title: '', description: '', frequencyDays: '30', nextDueAt: '', assigneeId: '', priority: 'MEDIUM', checklist: '' };

/** How often a schedule runs, in words. */
export function describeFrequency(days: number): string {
  return FREQUENCY_OPTIONS.find((option) => option.value === String(days))?.label ?? `Every ${days} days`;
}
