export const TRAINING_STATUSES = ['COMPLIANT', 'EXPIRING', 'EXPIRED', 'MISSING'] as const;
export type TrainingStatus = (typeof TRAINING_STATUSES)[number];

/** Days before expiry when a completion starts to show as expiring. */
export const TRAINING_EXPIRING_DAYS = 30;

const DAY = 86_400_000;

/**
 * The state of one required course for one person, from their completions.
 * The most recent completion counts; a course with no expiry never lapses.
 */
export function trainingStatus(completions: Array<{ completedAt: Date; expiresAt: Date | null }>, today: Date): TrainingStatus {
  if (!completions.length) return 'MISSING';
  const latest = completions.reduce((best, entry) => (entry.completedAt > best.completedAt ? entry : best));
  if (!latest.expiresAt) return 'COMPLIANT';
  if (latest.expiresAt.getTime() < today.getTime()) return 'EXPIRED';
  if (latest.expiresAt.getTime() - today.getTime() <= TRAINING_EXPIRING_DAYS * DAY) return 'EXPIRING';
  return 'COMPLIANT';
}

/** Percentage of required courses that are in date (compliant or expiring). 100 when nothing is required. */
export function trainingCompliancePercent(statuses: TrainingStatus[]): number {
  if (!statuses.length) return 100;
  const inDate = statuses.filter((status) => status === 'COMPLIANT' || status === 'EXPIRING').length;
  return Math.round((inDate / statuses.length) * 100);
}

/** When a completion lapses: its date plus the course's validity, or null when it never does. */
export function expiryFor(completedAt: Date, validityMonths: number | null): Date | null {
  if (!validityMonths) return null;
  const expiry = new Date(completedAt);
  expiry.setUTCMonth(expiry.getUTCMonth() + validityMonths);
  return expiry;
}
