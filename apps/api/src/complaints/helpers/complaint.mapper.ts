import type { ComplaintCommunicationView, ComplaintSummary } from '@growthplug-care/shared-types';
import { computeDeadline } from './complaint-deadline.helper';

export const SUMMARY_INCLUDE = {
  careHome: { select: { name: true } },
  handler: { select: { displayName: true } },
} as const;

export function toSummary(row: any, now = new Date()): ComplaintSummary {
  const deadline = computeDeadline(row, now);
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    category: row.category,
    receivedAt: row.receivedAt.toISOString(),
    complainantName: row.complainantName,
    status: row.status,
    outcome: row.outcome,
    handlerId: row.handlerId,
    handlerName: row.handler?.displayName ?? null,
    acknowledgementDue: row.acknowledgementDue.toISOString(),
    acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
    responseDeadline: row.responseDeadline.toISOString(),
    responseSentAt: row.responseSentAt?.toISOString() ?? null,
    nextDeadline: deadline.next,
    nextDeadlineDate: deadline.nextDate?.toISOString() ?? null,
    deadlineState: deadline.state,
    daysRemaining: deadline.daysRemaining,
    isOverdue: deadline.state === 'OVERDUE',
    reopenCount: row.reopenCount,
    severity: row.severity ?? null,
    investigationRequired: row.investigationRequired ?? null,
  };
}

export function toCommunication(row: any): ComplaintCommunicationView {
  return { id: row.id, direction: row.direction, channel: row.channel, summary: row.summary, occurredAt: row.occurredAt.toISOString(), recordedByName: row.recordedByName };
}
