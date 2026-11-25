import type { WarrantyState } from '@growthplug-care/shared-types';
import { LICENCE_MILESTONE_DAYS, LICENCE_RENEWING_DAYS, WARRANTY_EXPIRING_DAYS } from '../constants/business.constants';
import type { LicenceAssessment } from '../interfaces/business.interface';
import { daysBetween } from './contract-status.helper';

/** Whether a licence is in date, due for renewal soon, or past its renewal date. Cancelled licences are never chased. */
export function assessLicence(licence: { status: string; renewalDate: Date | null }, today: Date): LicenceAssessment {
  if (licence.status === 'CANCELLED' || !licence.renewalDate) return { renewalState: 'OK', daysToRenewal: null, milestone: null };
  const days = daysBetween(today, licence.renewalDate);
  if (days < 0) return { renewalState: 'OVERDUE', daysToRenewal: days, milestone: 'RENEWAL_PASSED' };
  if (days <= LICENCE_MILESTONE_DAYS.RENEWAL_30) return { renewalState: 'RENEWING', daysToRenewal: days, milestone: 'RENEWAL_30' };
  if (days <= LICENCE_MILESTONE_DAYS.RENEWAL_60) return { renewalState: 'RENEWING', daysToRenewal: days, milestone: 'RENEWAL_60' };
  return { renewalState: days <= LICENCE_RENEWING_DAYS ? 'RENEWING' : 'OK', daysToRenewal: days, milestone: null };
}

/** Share of seats in use; can pass 100 when a licence is over-allocated. */
export function seatUtilisation(seatsUsed: number, seats: number): number {
  if (seats <= 0) return seatsUsed > 0 ? 100 : 0;
  return Math.round((seatsUsed / seats) * 100);
}

export function warrantyState(expiry: Date | null, today: Date): WarrantyState {
  if (!expiry) return 'UNKNOWN';
  const days = daysBetween(today, expiry);
  if (days < 0) return 'EXPIRED';
  return days <= WARRANTY_EXPIRING_DAYS ? 'EXPIRING' : 'IN_WARRANTY';
}
