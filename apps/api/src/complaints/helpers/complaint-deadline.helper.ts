import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ACKNOWLEDGEMENT_DAYS, DAY_MS, DUE_SOON_DAYS, OPEN_COMPLAINT_STATUSES, RESPONSE_DAYS } from '../constants/complaint.constants';
import type { DeadlineInput, DeadlineResult } from '../interfaces/complaint-deadline.interface';

export function addDays(from: Date, days: number): Date {
  const date = startOfUtcDay(from);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

/** Both deadlines are fixed when the complaint arrives. */
export function deadlinesFor(receivedAt: Date) {
  return { acknowledgementDue: addDays(receivedAt, ACKNOWLEDGEMENT_DAYS), responseDeadline: addDays(receivedAt, RESPONSE_DAYS) };
}

/**
 * Which deadline is counting and how close it is. The acknowledgement counts until it is recorded, then the
 * response counts until it is sent. A finished complaint, or one both acknowledged and answered, has met them.
 */
export function computeDeadline(complaint: DeadlineInput, now = new Date()): DeadlineResult {
  const finished = !(OPEN_COMPLAINT_STATUSES as readonly string[]).includes(complaint.status);
  const next = complaint.acknowledgedAt === null ? 'ACKNOWLEDGEMENT' : complaint.responseSentAt === null ? 'RESPONSE' : null;
  if (finished || !next) return { state: 'MET', next: null, nextDate: null, daysRemaining: null };
  const nextDate = next === 'ACKNOWLEDGEMENT' ? complaint.acknowledgementDue : complaint.responseDeadline;
  const daysRemaining = Math.round((startOfUtcDay(nextDate).getTime() - startOfUtcDay(now).getTime()) / DAY_MS);
  const state = daysRemaining < 0 ? 'OVERDUE' : daysRemaining <= DUE_SOON_DAYS ? 'DUE_SOON' : 'ON_TRACK';
  return { state, next, nextDate, daysRemaining };
}

/**
 * The same rule as `computeDeadline`, as a database filter. A complaint is overdue when the deadline that is
 * counting has passed, and due soon when it falls within the next few days.
 */
export function deadlineWhere(state: 'OVERDUE' | 'DUE_SOON', now = new Date()) {
  const today = startOfUtcDay(now);
  const horizon = addDays(today, DUE_SOON_DAYS + 1);
  const counting = (field: 'acknowledgementDue' | 'responseDeadline', range: object) =>
    field === 'acknowledgementDue' ? { acknowledgedAt: null, acknowledgementDue: range } : { acknowledgedAt: { not: null }, responseSentAt: null, responseDeadline: range };
  const range = state === 'OVERDUE' ? { lt: today } : { gte: today, lt: horizon };
  return {
    status: { in: [...OPEN_COMPLAINT_STATUSES] as never[] },
    OR: [counting('acknowledgementDue', range), counting('responseDeadline', range)],
  };
}
