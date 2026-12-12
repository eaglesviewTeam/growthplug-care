import type { ResidentResuscitationStatus, ResidentStatus, ResidentSummary } from '@growthplug-care/shared-types';
import { DAY_MS, DOLS_WARNING_DAYS } from '../constants/resident.constants';
import type { ResidentSummaryRow } from '../interfaces/resident-row.interface';

export const SUMMARY_INCLUDE = {
  careHome: { select: { name: true } },
  room: { select: { name: true } },
  contacts: { select: { isEmergencyContact: true } },
} as const;

export function displayName(row: { firstName: string; lastName: string; preferredName: string | null }): string {
  const first = row.preferredName?.trim() || row.firstName;
  return `${first} ${row.lastName}`;
}

export function ageInYears(dateOfBirth: Date | null, now = new Date()): number | null {
  if (!dateOfBirth) return null;
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const birthdayPassed = now.getUTCMonth() > dateOfBirth.getUTCMonth() || (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() >= dateOfBirth.getUTCDate());
  if (!birthdayPassed) age -= 1;
  return age;
}

/** True when an authorisation ends within the warning period or has already ended. */
export function isDolsExpiringSoon(row: { dolsInPlace: boolean; dolsExpiry: Date | null; status: string }, now = new Date()): boolean {
  if (!row.dolsInPlace || !row.dolsExpiry) return false;
  if (!['ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL'].includes(row.status)) return false;
  return row.dolsExpiry.getTime() <= now.getTime() + DOLS_WARNING_DAYS * DAY_MS;
}

export function toSummary(row: ResidentSummaryRow, keyWorkerNames: Map<string, string>, photoIds: Map<string, string> = new Map(), now = new Date()): ResidentSummary {
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    firstName: row.firstName,
    lastName: row.lastName,
    preferredName: row.preferredName,
    displayName: displayName(row),
    status: row.status as ResidentStatus,
    dateOfBirth: row.dateOfBirth?.toISOString() ?? null,
    ageYears: ageInYears(row.dateOfBirth, now),
    roomId: row.roomId,
    roomName: row.room?.name ?? null,
    admissionDate: row.admissionDate?.toISOString() ?? null,
    keyWorkerId: row.keyWorkerId,
    keyWorkerName: row.keyWorkerId ? (keyWorkerNames.get(row.keyWorkerId) ?? null) : null,
    hasAllergies: row.allergies.length > 0,
    resuscitationStatus: row.resuscitationStatus as ResidentResuscitationStatus,
    dolsInPlace: row.dolsInPlace,
    dolsExpiry: row.dolsExpiry?.toISOString() ?? null,
    dolsExpiringSoon: isDolsExpiringSoon(row, now),
    hasEmergencyContact: row.contacts.some((contact) => contact.isEmergencyContact),
    photoEvidenceId: photoIds.get(row.id) ?? null,
  };
}
