import type { CareResidentRef } from './care.types';

export const CARE_ACTIVITY_OUTCOMES = ['DONE', 'NOT_DONE', 'REFUSED'] as const;
export type CareActivityOutcome = (typeof CARE_ACTIVITY_OUTCOMES)[number];
export const CARE_ACTIVITY_STATES = ['DUE', 'OVERDUE', ...CARE_ACTIVITY_OUTCOMES] as const;
export type CareActivityState = (typeof CARE_ACTIVITY_STATES)[number];
export const CARE_ACTIVITY_STATE_LABELS: Record<CareActivityState, string> = { DUE: 'To do', OVERDUE: 'Overdue', DONE: 'Done', NOT_DONE: 'Not done', REFUSED: 'Declined by resident' };
/** Sunday is 0, as in JavaScript dates. */
export const WEEKDAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export interface CareActivityView {
  id: string;
  title: string;
  instructions: string | null;
  dueTime: string | null;
  days: number[];
}

export interface CareActivityToday extends CareActivityView {
  state: CareActivityState;
  note: string | null;
  recordedById: string | null;
  recordedByName: string | null;
  recordedAt: string | null;
}

export interface CareDayResident {
  resident: CareResidentRef;
  activities: CareActivityToday[];
}

export interface CareDay {
  date: string;
  residents: CareDayResident[];
}

export interface CareDailyLogView {
  id: string;
  residentId: string;
  residentName: string;
  activityTitle: string;
  careDate: string;
  outcome: CareActivityOutcome;
  note: string | null;
  recordedById: string;
  recordedByName: string;
  recordedAt: string;
}

export interface CareAssignmentView {
  id: string;
  residentId: string;
  residentName: string;
  careHomeName: string;
  userId: string;
  userName: string;
  startsOn: string;
  endsOn: string | null;
}

export interface CarerOption {
  id: string;
  name: string;
}
