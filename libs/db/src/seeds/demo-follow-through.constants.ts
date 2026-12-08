import { SIGNATURE_PREFIX } from '@growthplug-care/shared-types';

/** A blank 1×1 PNG, enough to count as a signature in the demo audits. */
export const DEMO_SIGNATURE = SIGNATURE_PREFIX + 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

/**
 * Completed medication audits. `answers` follow the template's question order (null = not answered).
 * `findings` name a question by its position in the template (1 = first).
 */
export const DEMO_COMPLETED_AUDITS = [
  {
    home: 'OAK',
    status: 'APPROVED' as const,
    daysAgo: 35,
    answers: ['YES', 'YES', null, 'Two staff, every shift', '5', 'COMPLIANT', '0', 'Good practice throughout. Fridge log complete.', DEMO_SIGNATURE],
    findings: [] as Array<{ questionNumber: number; title: string; description: string; severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' }>,
  },
  {
    home: 'ELM',
    status: 'SUBMITTED' as const,
    daysAgo: 4,
    answers: ['NO', 'YES', 'The nurse was called to a fall mid-round and left the trolley.', 'Two staff, daily', '3', 'NON_COMPLIANT', '2', 'Two MAR gaps on the first floor.', DEMO_SIGNATURE],
    findings: [
      { questionNumber: 1, title: 'Medicines trolley left unlocked', description: 'The trolley was found unlocked and unattended in the first-floor corridor.', severity: 'HIGH' as const },
      { questionNumber: 6, title: 'Gaps in MAR charts', description: 'Two administrations on the first floor were not signed for.', severity: 'MEDIUM' as const },
    ],
  },
  {
    home: 'BIR',
    status: 'APPROVED' as const,
    daysAgo: 60,
    answers: ['YES', 'NO', null, 'Two staff, daily', '4', 'COMPLIANT', '1', 'Fridge log missed two days; reminded night staff.', DEMO_SIGNATURE],
    findings: [],
  },
];

/** Compliance reviews sent for approval, so the approvals queue has work in it. Requirement index is into DEMO_REQUIREMENTS. */
export const DEMO_PENDING_REVIEWS = [
  { requirementIndex: 0, home: 'ELM', newStatus: 'COMPLIANT' as const, comments: 'Both missed extinguisher checks are now done and logged.' },
  { requirementIndex: 1, home: 'OAK', newStatus: 'COMPLIANT' as const, comments: 'Recording gaps closed; staff briefed at handover.' },
  { requirementIndex: 0, home: 'MIL', newStatus: 'PARTIALLY_COMPLIANT' as const, comments: 'Escape route cleared; signage replacement still on order.' },
];

/** Notifications per demo user key. `read: false` leaves it unread. */
export const DEMO_NOTIFICATIONS: Array<{ user: string; type: string; title: string; body: string; link: string; hoursAgo: number; read: boolean; /** Home code when the notification is about one care home. */ home?: string }> = [
  { user: 'sarah', type: 'insight.critical', title: 'Elm Grove: incident rate rising', home: 'ELM', body: 'Falls at Elm Grove have doubled against the three-month average.', link: '/insights/', hoursAgo: 3, read: false },
  { user: 'sarah', type: 'business.overspend', title: 'Agency staffing over budget', home: 'MIL', body: 'Mill Lane Care is 18% over its agency staffing budget this month.', link: '/business/?tab=overview', hoursAgo: 20, read: false },
  { user: 'sarah', type: 'compliance.approval.requested', title: '3 reviews awaiting approval', body: 'Compliance reviews from Elm Grove, Oakfield House and Mill Lane Care need a decision.', link: '/compliance/approvals/', hoursAgo: 30, read: true },
  { user: 'compliance', type: 'compliance.approval.requested', title: 'Review submitted for approval', home: 'ELM', body: 'Tom Reeves submitted a fire safety review for Elm Grove.', link: '/compliance/approvals/', hoursAgo: 2, read: false },
  { user: 'compliance', type: 'audit.review.requested', title: 'Audit ready for review', home: 'ELM', body: 'The medication audit at Elm Grove scored below the pass mark.', link: '/audits/', hoursAgo: 5, read: false },
  { user: 'compliance', type: 'action.verification.requested', title: 'Action ready to verify', body: 'A corrective action has been submitted as complete.', link: '/actions/?status=SUBMITTED', hoursAgo: 26, read: true },
  { user: 'regional', type: 'action.escalated', title: 'Overdue action escalated', home: 'WIL', body: 'An action at Willow Court is 6 days past its due date.', link: '/actions/', hoursAgo: 8, read: false },
  { user: 'regional', type: 'compliance.review.due', title: 'Reviews due this week', body: 'Four compliance reviews across the South East are due in the next 7 days.', link: '/compliance/', hoursAgo: 28, read: true },
  { user: 'oakfield', type: 'compliance.assigned', title: 'New requirement assigned', home: 'OAK', body: 'You are the owner of a new requirement for Oakfield House.', link: '/compliance/', hoursAgo: 4, read: false },
  { user: 'oakfield', type: 'catering.check_failed', title: 'Kitchen check failed', home: 'OAK', body: 'The fridge temperature at Oakfield House was out of range this morning.', link: '/catering/kitchen-checks/', hoursAgo: 9, read: false },
  { user: 'oakfield', type: 'document.acknowledgement', title: 'Policies to acknowledge', home: 'OAK', body: 'Staff at Oakfield House have policies waiting for acknowledgement.', link: '/documents/acknowledgements/', hoursAgo: 50, read: true },
  { user: 'willow', type: 'action.assigned', title: 'Action assigned to you', home: 'WIL', body: 'You own a new corrective action at Willow Court.', link: '/actions/', hoursAgo: 6, read: false },
  { user: 'willow', type: 'workforce.training_expiring', title: 'Training expiring', home: 'WIL', body: 'Three staff at Willow Court have training that expires this month.', link: '/workforce/', hoursAgo: 40, read: true },
  { user: 'elm', type: 'audit.returned', title: 'Audit findings to address', home: 'ELM', body: 'The medication audit raised two findings at Elm Grove.', link: '/audits/', hoursAgo: 3, read: false },
  { user: 'elm', type: 'complaint.assigned', title: 'Complaint assigned', home: 'ELM', body: 'A family complaint at Elm Grove has been assigned to you.', link: '/complaints/', hoursAgo: 22, read: false },
  { user: 'auditor', type: 'audit.assigned', title: 'Audit scheduled', home: 'WIL', body: 'You are booked to audit Willow Court next week.', link: '/audits/', hoursAgo: 12, read: false },
  { user: 'priya', type: 'task.assigned', title: 'Tasks for today', home: 'OAK', body: 'You have tasks due at Oakfield House.', link: '/my-tasks/', hoursAgo: 1, read: false },
  { user: 'priya', type: 'workforce.training_expiring', title: 'Your training is due', body: 'Moving and handling refresher is due in 14 days.', link: '/workforce/me/', hoursAgo: 30, read: true },
];

/** Escalation rules shown under Administration → Escalation. */
export const DEMO_ESCALATION_RULES = [
  { name: 'Overdue corrective actions', trigger: 'OVERDUE_ACTION', afterDays: 3, notifyHomeManager: true, notifyRegionalManager: true },
  { name: 'Overdue audits', trigger: 'OVERDUE_AUDIT', afterDays: 5, notifyHomeManager: true, notifyRegionalManager: false },
  { name: 'Compliance reviews past due', trigger: 'OVERDUE_COMPLIANCE_REVIEW', afterDays: 7, notifyHomeManager: true, notifyRegionalManager: true },
  { name: 'Unacknowledged policies', trigger: 'UNACKNOWLEDGED_POLICY', afterDays: 14, notifyHomeManager: true, notifyRegionalManager: false },
  { name: 'Expired training', trigger: 'TRAINING_EXPIRED', afterDays: 1, notifyHomeManager: true, notifyRegionalManager: false },
];

type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type InsightKind = 'PREDICTED_NON_COMPLIANCE' | 'RISK_SIGNAL' | 'AUDIT_RECOMMENDATION' | 'WORKFLOW_RECOMMENDATION' | 'BENCHMARK' | 'PORTFOLIO';

/** Insights as the daily generator would write them. `home` null makes it organisation-wide. */
export const DEMO_INSIGHTS: Array<{ kind: InsightKind; home: string | null; sourceKey: string; title: string; summary: string; severity: Severity; score: number; permission: string; figures: Record<string, number | string>; recommendation: string; status: 'NEW' | 'ACKNOWLEDGED' }> = [
  { kind: 'PREDICTED_NON_COMPLIANCE', home: 'ELM', sourceKey: 'demo:compliance:fire-safety:ELM', title: 'Fire safety likely to fall out of compliance', summary: 'Two missed checks and an overdue review point to fire safety becoming non-compliant at Elm Grove within 30 days.', severity: 'HIGH', score: 0.78, permission: 'compliance:view', figures: { missedChecks: 2, daysOverdue: 3 }, recommendation: 'Book the overdue review this week and confirm weekly extinguisher checks.', status: 'NEW' },
  { kind: 'RISK_SIGNAL', home: 'ELM', sourceKey: 'demo:incidents:falls:ELM', title: 'Falls are rising at Elm Grove', summary: 'Six falls in the last 30 days against a three-month average of two.', severity: 'CRITICAL', score: 0.9, permission: 'incident:view', figures: { recent: 6, baseline: 2 }, recommendation: 'Review falls risk assessments and night staffing on the first floor.', status: 'NEW' },
  { kind: 'AUDIT_RECOMMENDATION', home: 'WIL', sourceKey: 'demo:audit:medication:WIL', title: 'Medication audit recommended at Willow Court', summary: 'No medication audit in 90 days and two medicines incidents this month.', severity: 'MEDIUM', score: 0.62, permission: 'audit:view', figures: { daysSinceAudit: 94, incidents: 2 }, recommendation: 'Schedule a medication management audit in the next two weeks.', status: 'NEW' },
  { kind: 'WORKFLOW_RECOMMENDATION', home: 'OAK', sourceKey: 'demo:actions:bottleneck:OAK', title: 'Actions waiting on verification', summary: 'Three completed actions at Oakfield House have waited over 7 days to be verified.', severity: 'MEDIUM', score: 0.55, permission: 'correctiveAction:view', figures: { waiting: 3, averageDays: 9 }, recommendation: 'Ask the compliance manager to clear the verification queue.', status: 'ACKNOWLEDGED' },
  { kind: 'RISK_SIGNAL', home: 'MIL', sourceKey: 'demo:complaints:volume:MIL', title: 'Complaints up at Mill Lane Care', summary: 'Four complaints this month, mostly about communication with families.', severity: 'MEDIUM', score: 0.58, permission: 'complaint:view', figures: { recent: 4, baseline: 1 }, recommendation: 'Hold a relatives’ meeting and agree a regular update routine.', status: 'NEW' },
  { kind: 'BENCHMARK', home: 'RIV', sourceKey: 'demo:benchmark:training:RIV', title: 'Training compliance below peers', summary: 'Riverside Manor is in the bottom quartile for training compliance.', severity: 'LOW', score: 0.4, permission: 'workforce:view', figures: { value: '71%', peerMedian: '89%' }, recommendation: 'Book the overdue mandatory courses for night staff.', status: 'NEW' },
  { kind: 'PORTFOLIO', home: null, sourceKey: 'portfolio:theme:medicines', title: 'Medicines recording is a group-wide theme', summary: 'Recording gaps in medicines appear at three of six homes this quarter.', severity: 'HIGH', score: 0.71, permission: 'dashboard:view', figures: { homes: 3, findings: 7 }, recommendation: 'Run a group-wide MAR chart refresher and re-audit in 6 weeks.', status: 'NEW' },
];

/** Monthly benchmark figures per home: this month, then last month. Order matches BENCHMARK_METRICS. */
export const DEMO_BENCHMARKS: Record<string, { current: number[]; previous: number[] }> = {
  //            compliance, overdueActions, incidentRate, auditPass, complaints, training, acknowledgement, maintenanceBacklog
  OAK: { current: [92, 1, 2.1, 100, 0, 95, 97, 2], previous: [89, 2, 2.4, 100, 1, 93, 94, 3] },
  WIL: { current: [84, 3, 3.0, 80, 1, 88, 90, 4], previous: [86, 2, 2.8, 85, 1, 90, 92, 3] },
  ELM: { current: [71, 5, 6.2, 29, 2, 82, 85, 6], previous: [78, 3, 3.9, 70, 1, 84, 88, 5] },
  BIR: { current: [88, 1, 2.5, 90, 0, 91, 93, 2], previous: [85, 2, 2.7, 88, 0, 89, 90, 2] },
  MIL: { current: [80, 2, 3.4, 85, 4, 86, 89, 5], previous: [83, 2, 3.1, 85, 2, 87, 90, 4] },
  RIV: { current: [86, 2, 2.8, 90, 1, 71, 88, 3], previous: [84, 3, 3.0, 88, 1, 74, 86, 4] },
};
