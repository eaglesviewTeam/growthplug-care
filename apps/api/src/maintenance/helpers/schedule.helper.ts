const DAY = 86_400_000;

const startOfDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** A schedule is due once its next date is today or earlier. */
export function isScheduleDue(nextDueAt: Date, today: Date): boolean {
  return startOfDay(nextDueAt).getTime() <= startOfDay(today).getTime();
}

/**
 * Whether the sweep should raise a work order now: the schedule is on, it has come due,
 * and its previous work order is not still open (so overdue jobs never pile up).
 */
export function shouldGenerateWorkOrder(schedule: { isActive: boolean; nextDueAt: Date }, today: Date, hasOpenWorkOrder: boolean): boolean {
  return schedule.isActive && isScheduleDue(schedule.nextDueAt, today) && !hasOpenWorkOrder;
}

/** The next date after a planned job was finished: the frequency counts from completion, not from the old due date. */
export function advanceSchedule(completedAt: Date, frequencyDays: number): Date {
  return new Date(startOfDay(completedAt).getTime() + frequencyDays * DAY);
}

/** The earliest next date across an asset's active schedules, or null when it has none. */
export function earliestNextDue(schedules: Array<{ isActive: boolean; nextDueAt: Date }>): Date | null {
  const dates = schedules.filter((schedule) => schedule.isActive).map((schedule) => schedule.nextDueAt.getTime());
  return dates.length ? new Date(Math.min(...dates)) : null;
}
