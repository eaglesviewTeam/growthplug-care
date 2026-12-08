import type { TimesheetFigures, TimesheetInput } from '../interfaces/timesheet.interface';

/** Pay follows the time worked up to the plan; anything beyond needs overtime approval. */
export function timesheetFigures(input: TimesheetInput): TimesheetFigures {
  const over = input.actualMinutes - input.scheduledMinutes;
  const extraMinutes = over > input.overtimeThreshold ? over : 0;
  return { extraMinutes, payableMinutes: Math.min(input.actualMinutes, input.scheduledMinutes) + Math.min(input.approvedOvertimeMinutes, extraMinutes) };
}

const round = (value: number) => Math.round(value * 100) / 100;
export const asHours = (minutes: number) => round(minutes / 60);

/** Estimated pay, or null when no rate is held. Overtime is paid at its category's multiplier. */
export function estimatedPay(payableMinutes: number, overtimeMinutes: number, hourlyRate: number | null | undefined, multiplier = 1): number | null {
  if (hourlyRate === null || hourlyRate === undefined) return null;
  return round(((payableMinutes - overtimeMinutes) / 60) * hourlyRate + (overtimeMinutes / 60) * hourlyRate * multiplier);
}
