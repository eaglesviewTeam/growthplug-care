import { categoryForType, resolveChannels, typesInCategory } from './notification-category.helper';

describe('categoryForType', () => {
  it.each([
    ['safeguarding.raised', 'feedback'],
    ['incident.escalated', 'feedback'],
    ['action.escalated', 'escalations'],
    ['task.escalated', 'escalations'],
    ['escalation.overdue-action', 'escalations'],
    ['audit.review.requested', 'approval_requests'],
    ['compliance.approval.requested', 'approval_requests'],
    ['action.verification.requested', 'approval_requests'],
    ['incident.review', 'approval_requests'],
    ['document.published', 'policies'],
    ['document.acknowledgement-due', 'policies'],
    ['training.expiring', 'training'],
    ['audit.returned', 'decisions_and_rejections'],
    ['compliance.review.returned', 'decisions_and_rejections'],
    ['action.reopened', 'decisions_and_rejections'],
    ['compliance.review.due', 'reminders_and_overdue'],
    ['risk.review-overdue', 'reminders_and_overdue'],
    ['task.assigned', 'assignments'],
    ['action.raised', 'assignments'],
    ['incident.reported', 'feedback'],
    ['complaint.received', 'feedback'],
    ['compliment.received', 'feedback'],
    ['risk.created', 'risks_and_alerts'],
    ['something.unknown', 'system'],
  ])('puts %s in %s', (type, category) => expect(categoryForType(type)).toBe(category));
});

describe('typesInCategory', () => {
  it('keeps only the types of that category', () => {
    expect(typesInCategory(['task.assigned', 'action.escalated', 'audit.assigned'], 'assignments')).toEqual(['task.assigned', 'audit.assigned']);
  });
});

describe('resolveChannels', () => {
  it('uses the defaults when nothing is stored', () => {
    expect(resolveChannels('assignments', null)).toEqual({ inApp: true, email: false });
    expect(resolveChannels('reminders_and_overdue', undefined)).toEqual({ inApp: true, email: true });
  });
  it('respects a stored choice for ordinary categories', () => {
    expect(resolveChannels('assignments', { inApp: false, email: true })).toEqual({ inApp: false, email: true });
  });
  it('never switches off in-app for a locked category', () => {
    expect(resolveChannels('feedback', { inApp: false, email: false })).toEqual({ inApp: true, email: false });
    expect(resolveChannels('escalations', null)).toEqual({ inApp: true, email: true });
  });
});
