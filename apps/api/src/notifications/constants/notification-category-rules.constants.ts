import type { NotificationCategory } from '@growthplug-care/shared-types';

export interface NotificationCategoryRule {
  category: NotificationCategory;
  /** Matches the notification `type`, for example `action.assigned`. */
  pattern: RegExp;
}

/** Checked in order; the first match decides the category and anything unmatched is "system". */
export const NOTIFICATION_CATEGORY_RULES: readonly NotificationCategoryRule[] = [
  { category: 'safeguarding', pattern: /^safeguarding\./ },
  { category: 'critical_incidents', pattern: /^incident\.escalated$/ },
  { category: 'escalations', pattern: /^escalation\.|\.escalated$/ },
  { category: 'approval_requests', pattern: /approval\.requested$|review\.requested$|verification\.requested$|^incident\.review$/ },
  { category: 'policies', pattern: /^(document|policy)\.|acknowledg/ },
  { category: 'training', pattern: /^training\./ },
  { category: 'decisions_and_rejections', pattern: /\.(returned|rejected|decision|approved|reopened)$/ },
  { category: 'reminders_and_overdue', pattern: /overdue|review\.due$|review-due|reminder|deadline/ },
  { category: 'reminders_and_overdue', pattern: /^(housekeeping\.check_|catering\.checks_missing|maintenance\.asset_due|continuity\.|transport\.|business\.|resident\.|care\.review|procurement\.)/ },
  { category: 'complaints_and_risks', pattern: /^(ipc\.|maintenance\.urgent|catering\.check_failed|care\.flag)/ },
  { category: 'assignments', pattern: /\.(assigned|raised)$/ },
  { category: 'complaints_and_risks', pattern: /^(incident|complaint|risk)\./ },
];
