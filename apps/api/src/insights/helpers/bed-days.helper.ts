import { DAY_MS } from '../constants/insight.constants';

/** Whole days a resident was in the home during [periodStart, periodEnd], counting both ends. Zero without an admission date. */
export function occupiedDays(resident: { admissionDate: Date | null; dischargeDate: Date | null }, periodStart: Date, periodEnd: Date): number {
  if (!resident.admissionDate) return 0;
  const from = Math.max(resident.admissionDate.getTime(), periodStart.getTime());
  const to = Math.min(resident.dischargeDate ? resident.dischargeDate.getTime() : periodEnd.getTime(), periodEnd.getTime());
  if (to < from) return 0;
  return Math.floor((to - from) / DAY_MS) + 1;
}

export function occupiedBedDays(residents: Array<{ admissionDate: Date | null; dischargeDate: Date | null }>, periodStart: Date, periodEnd: Date): number {
  return residents.reduce((sum, resident) => sum + occupiedDays(resident, periodStart, periodEnd), 0);
}

/** Incidents per 1,000 occupied bed days, to one decimal place. Falls back to the plain count when occupancy is unknown. */
export function incidentRate(incidents: number, bedDays: number): number {
  if (bedDays <= 0) return incidents;
  return Math.round((incidents / bedDays) * 10_000) / 10;
}

/** The first day of the month containing `date`, and the last millisecond of it (or `now` for the current month). */
export function monthWindow(date: Date, now = new Date()): { start: Date; end: Date } {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - 1);
  return { start, end: monthEnd > now ? now : monthEnd };
}
