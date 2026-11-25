import type { ComplaintSummary } from '@growthplug-care/shared-types';
import { formatDate } from '@growthplug-care/shared-ui';

/** "Reply due 12 Dec 2026 · 3 days left", or what is overdue and by how much. */
export function describeDeadline(complaint: Pick<ComplaintSummary, 'nextDeadline' | 'nextDeadlineDate' | 'daysRemaining' | 'deadlineState'>): string {
  if (complaint.deadlineState === 'MET' || !complaint.nextDeadline || complaint.daysRemaining === null) return 'Deadlines met';
  const what = complaint.nextDeadline === 'ACKNOWLEDGEMENT' ? 'Acknowledgement' : 'Reply';
  const days = complaint.daysRemaining;
  const when = days < 0 ? `${-days} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'due today' : `${days} day${days === 1 ? '' : 's'} left`;
  return `${what} due ${formatDate(complaint.nextDeadlineDate)} · ${when}`;
}
