import { STAFF_CHECK_TYPES, type StaffCheckRow, type StaffCheckStatus, type StaffCheckView } from '@growthplug-care/shared-types';

interface StoredCheck {
  checkType: string;
  status: string;
  completedOn: Date | null;
  expiresOn: Date | null;
  reference: string | null;
  note: string | null;
}

const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;

/** Every check for a person, in a fixed order. One that was cleared but has passed its date reads as out of date. */
export function checksFor(stored: StoredCheck[], today: Date): StaffCheckView[] {
  const now = today.toISOString().slice(0, 10);
  return STAFF_CHECK_TYPES.map((checkType) => {
    const found = stored.find((row) => row.checkType === checkType);
    if (!found) return { checkType, status: 'NOT_STARTED', completedOn: null, expiresOn: null, reference: null, note: null };
    const expired = found.status === 'CLEARED' && !!found.expiresOn && day(found.expiresOn)! < now;
    return { checkType, status: expired ? 'EXPIRED' : (found.status as StaffCheckStatus), completedOn: day(found.completedOn), expiresOn: day(found.expiresOn), reference: found.reference, note: found.note };
  });
}

export const clearedCount = (checks: StaffCheckView[]) => checks.filter((check) => check.status === 'CLEARED').length;

export function toCheckRow(person: { id: string; displayName: string; jobTitle: string | null }, stored: StoredCheck[], today: Date): StaffCheckRow {
  const checks = checksFor(stored, today);
  return { userId: person.id, name: person.displayName, jobTitle: person.jobTitle, checks, clearedCount: clearedCount(checks) };
}
