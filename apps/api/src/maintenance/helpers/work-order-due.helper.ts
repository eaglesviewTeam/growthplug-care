import type { RiskLevel, WorkOrderStatus } from '@growthplug-care/shared-types';
import { OPEN_WORK_ORDER_STATUSES } from '@growthplug-care/shared-types';
import { DUE_DAYS_BY_PRIORITY } from '../constants/maintenance.constants';

const DAY = 86_400_000;

const startOfDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** When a job reported on `from` must be finished, by its priority. */
export function reactiveDueDate(priority: RiskLevel, from: Date): Date {
  return new Date(startOfDay(from).getTime() + DUE_DAYS_BY_PRIORITY[priority] * DAY);
}

/** A planned job generated when `scheduledFor` arrives is due the priority's number of days after it. */
export function preventiveDueDate(priority: RiskLevel, scheduledFor: Date): Date {
  return new Date(startOfDay(scheduledFor).getTime() + DUE_DAYS_BY_PRIORITY[priority] * DAY);
}

/** Overdue is never stored: an open job is overdue once its due date is before today. */
export function isWorkOrderOverdue(status: WorkOrderStatus, dueDate: Date | null, today: Date): boolean {
  return !!dueDate && OPEN_WORK_ORDER_STATUSES.includes(status) && dueDate.getTime() < startOfDay(today).getTime();
}
