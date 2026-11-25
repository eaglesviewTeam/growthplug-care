import type { VehicleComplianceState, VehicleDocuments, VehicleDocumentStatus } from '@growthplug-care/shared-types';
import { DAY_MS, DOCUMENT_DUE_SOON_DAYS, DOCUMENT_REMINDER_MILESTONES } from '../constants/transport.constants';
import type { VehicleDateFacts } from '../interfaces/transport-conflict.interface';

const startOfDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** Whole days from today to the date. A document is in date through its due day, so it is EXPIRED from the day after. */
export function daysUntil(date: Date, now: Date): number {
  return Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS);
}

export function documentStatus(date: Date | null | undefined, now: Date): VehicleDocumentStatus {
  if (!date) return { state: 'NOT_RECORDED', dueDate: null, daysRemaining: null };
  const days = daysUntil(date, now);
  const state: VehicleComplianceState = days < 0 ? 'EXPIRED' : days <= DOCUMENT_DUE_SOON_DAYS ? 'DUE_SOON' : 'COMPLIANT';
  return { state, dueDate: date.toISOString(), daysRemaining: days };
}

export function vehicleDocuments(vehicle: VehicleDateFacts, now: Date): VehicleDocuments {
  return {
    mot: documentStatus(vehicle.motDue, now),
    tax: documentStatus(vehicle.taxDue, now),
    insurance: documentStatus(vehicle.insuranceExpiry, now),
    service: documentStatus(vehicle.serviceDue, now),
  };
}

/**
 * The state of the documents that decide whether the vehicle may be driven (MOT, tax, insurance).
 * Service is left out: an overdue service is a warning, not a reason to refuse a booking.
 */
export function roadworthiness(documents: VehicleDocuments): VehicleComplianceState {
  const states = [documents.mot.state, documents.tax.state, documents.insurance.state];
  if (states.includes('EXPIRED')) return 'EXPIRED';
  if (states.includes('NOT_RECORDED')) return 'NOT_RECORDED';
  if (states.includes('DUE_SOON')) return 'DUE_SOON';
  return 'COMPLIANT';
}

/** The reminder stage a date has reached: 60, 30 or 7 days ahead, or 0 on and after the day. Null when none yet. */
export function reminderMilestone(daysRemaining: number): number | null {
  if (daysRemaining <= 0) return 0;
  const reached = DOCUMENT_REMINDER_MILESTONES.filter((milestone) => milestone > 0 && daysRemaining <= milestone);
  return reached.length ? Math.min(...reached) : null;
}
