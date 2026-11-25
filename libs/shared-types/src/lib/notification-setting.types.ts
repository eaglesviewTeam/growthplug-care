/** Kinds of notification a person can choose how to receive. */
export const NOTIFICATION_CATEGORIES = [
  'assignments',
  'approval_requests',
  'decisions_and_rejections',
  'reminders_and_overdue',
  'critical_incidents',
  'safeguarding',
  'complaints_and_risks',
  'policies',
  'training',
  'escalations',
  'system',
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface NotificationCategoryInfo {
  key: NotificationCategory;
  label: string;
  description: string;
  /** Locked categories always arrive in the app; they cannot be switched off. */
  locked: boolean;
  /** Used when the person has not chosen: in-app is always on, email depends on the category. */
  defaultEmail: boolean;
}

export const NOTIFICATION_CATEGORY_INFO: Record<NotificationCategory, NotificationCategoryInfo> = {
  assignments: { key: 'assignments', label: 'Work assigned to you', description: 'A task, review, audit, action or case has been given to you.', locked: false, defaultEmail: false },
  approval_requests: { key: 'approval_requests', label: 'Approval requests', description: 'Something is waiting for you to approve, verify or review.', locked: true, defaultEmail: true },
  decisions_and_rejections: { key: 'decisions_and_rejections', label: 'Decisions and sent-back work', description: 'Work you submitted was approved, sent back or reopened.', locked: false, defaultEmail: false },
  reminders_and_overdue: { key: 'reminders_and_overdue', label: 'Reminders and overdue work', description: 'Something is coming up, or is already late.', locked: false, defaultEmail: true },
  critical_incidents: { key: 'critical_incidents', label: 'Critical incidents', description: 'A serious incident needs urgent attention.', locked: true, defaultEmail: true },
  safeguarding: { key: 'safeguarding', label: 'Safeguarding', description: 'A safeguarding matter needs your attention. Messages never show the details.', locked: true, defaultEmail: true },
  complaints_and_risks: { key: 'complaints_and_risks', label: 'Incidents, complaints and risks', description: 'New incidents and complaints, and other updates on risks.', locked: false, defaultEmail: false },
  policies: { key: 'policies', label: 'Policies and documents', description: 'A policy was published, or you still need to read and acknowledge one.', locked: false, defaultEmail: false },
  training: { key: 'training', label: 'Training', description: 'Training that is about to expire or has expired.', locked: false, defaultEmail: false },
  escalations: { key: 'escalations', label: 'Escalations', description: 'Work has been overdue long enough to be passed to you.', locked: true, defaultEmail: true },
  system: { key: 'system', label: 'Everything else', description: 'Other messages from GrowthPlug Care.', locked: false, defaultEmail: false },
};

export interface NotificationPreferenceView {
  category: NotificationCategory;
  label: string;
  description: string;
  locked: boolean;
  inApp: boolean;
  email: boolean;
}

export interface NotificationPreferenceInput {
  category: NotificationCategory;
  inApp: boolean;
  email: boolean;
}

/** What can trigger a configurable escalation. */
export const ESCALATION_TRIGGERS = [
  'OVERDUE_ACTION',
  'OVERDUE_AUDIT',
  'OVERDUE_COMPLIANCE_REVIEW',
  'OVERDUE_TASK',
  'UNACKNOWLEDGED_POLICY',
  'TRAINING_EXPIRED',
  'RISK_REVIEW_OVERDUE',
  'COMPLAINT_OVERDUE',
] as const;
export type EscalationTrigger = (typeof ESCALATION_TRIGGERS)[number];

export const ESCALATION_TRIGGER_LABELS: Record<EscalationTrigger, string> = {
  OVERDUE_ACTION: 'A corrective action is overdue',
  OVERDUE_AUDIT: 'An audit is overdue',
  OVERDUE_COMPLIANCE_REVIEW: 'A compliance review is overdue',
  OVERDUE_TASK: 'A task is overdue',
  UNACKNOWLEDGED_POLICY: 'A policy has not been acknowledged',
  TRAINING_EXPIRED: 'Required training has expired',
  RISK_REVIEW_OVERDUE: 'A risk review is overdue',
  COMPLAINT_OVERDUE: 'A complaint response is overdue',
};

export interface EscalationRuleView {
  id: string;
  name: string;
  trigger: EscalationTrigger;
  triggerLabel: string;
  afterDays: number;
  notifyHomeManager: boolean;
  notifyRegionalManager: boolean;
  notifyUserIds: string[];
  notifyUserNames: string[];
  isActive: boolean;
  createdAt: string;
}

/** One category filter on the notification list. */
export const NOTIFICATION_CATEGORY_FILTER_ALL = '';
