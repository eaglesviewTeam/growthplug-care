import type { CleaningResult, OutbreakStatus } from '@growthplug-care/shared-types';

/** One line of the tick-list while it is being completed. */
export interface CheckAnswerForm {
  itemId: string;
  result: CleaningResult | '';
  note: string;
}

export interface ChecklistLineForm {
  label: string;
  critical: boolean;
}

export interface ScheduleForm {
  careHomeId: string;
  area: string;
  title: string;
  frequencyDays: string;
  assigneeId: string;
  firstDueAt: string;
  lines: ChecklistLineForm[];
}

export interface OutbreakForm {
  careHomeId: string;
  type: string;
  title: string;
  startedAt: string;
  area: string;
  residentsAffected: string;
  staffAffected: string;
  controlMeasures: string;
  isolationInPlace: boolean;
  leadId: string;
}

export type OutbreakDialogMode = Exclude<OutbreakStatus, 'SUSPECTED'> | 'AUTHORITY';

export interface IpcAuditForm {
  careHomeId: string;
  area: string;
  auditedAt: string;
  handHygieneScore: string;
  ppeScore: string;
  environmentScore: string;
  findings: string;
}
