import type { EscalationTrigger } from '@growthplug-care/shared-types';

const DAY_MS = 86_400_000;

/** Whole days between the due date and today; negative when it is not due yet. */
export function daysOverdue(dueDate: Date, today: Date): number {
  const dueDay = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.floor((todayDay - dueDay) / DAY_MS);
}

/** Late by at least `afterDays`. Something due today is never overdue, even when a rule says zero days. */
export function isEscalatable(dueDate: Date, afterDays: number, today: Date): boolean {
  const late = daysOverdue(dueDate, today);
  return late >= 1 && late >= afterDays;
}

/** One entry per rule and item, so the same escalation is sent once. */
export function escalationDedupeKey(ruleId: string, trigger: EscalationTrigger, entityId: string): string {
  return `${ruleId}:${trigger}:${entityId}`;
}

export interface RecipientSources {
  homeManagerId: string | null;
  regionalManagerId: string | null;
}

export interface RecipientRule {
  notifyHomeManager: boolean;
  notifyRegionalManager: boolean;
  notifyUserIds: string[];
}

/** Everyone a rule names for one item, without duplicates. */
export function escalationRecipients(rule: RecipientRule, sources: RecipientSources): string[] {
  const ids = [
    ...(rule.notifyHomeManager && sources.homeManagerId ? [sources.homeManagerId] : []),
    ...(rule.notifyRegionalManager && sources.regionalManagerId ? [sources.regionalManagerId] : []),
    ...rule.notifyUserIds,
  ];
  return [...new Set(ids.filter(Boolean))];
}
