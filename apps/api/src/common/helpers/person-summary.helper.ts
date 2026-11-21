import type { PersonSummary } from '@growthplug-care/shared-types';

export const PERSON_SELECT = { id: true, displayName: true, email: true } as const;

export function toPersonSummary(user: { id: string; displayName: string; email?: string } | null | undefined): PersonSummary | null {
  return user ? { id: user.id, displayName: user.displayName, email: user.email } : null;
}
