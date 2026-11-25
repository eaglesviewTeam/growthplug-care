import type { NotificationCategory } from '@growthplug-care/shared-types';

export const EMAIL_LINK_LABEL = 'Open GrowthPlug Care';

const GENERIC = 'Something needs your attention in GrowthPlug Care. Sign in to see the details.';

/** Email text per category. It never repeats the notification's own detail. */
export const EMAIL_BODY_TEXT: Record<NotificationCategory, string> = {
  assignments: 'Some work has been given to you. Sign in to see what it is.',
  approval_requests: 'Something is waiting for your decision. Sign in to review it.',
  decisions_and_rejections: 'There is an update on work you were involved in. Sign in to see it.',
  reminders_and_overdue: 'Something is coming up or is overdue. Sign in to see what it is.',
  critical_incidents: 'An incident needs urgent attention. Sign in to see the details.',
  safeguarding: 'A matter needs your attention. For privacy, the details are only shown after you sign in.',
  complaints_and_risks: GENERIC,
  policies: 'There is a policy or document for you to read or acknowledge. Sign in to open it.',
  training: 'Some training needs your attention. Sign in to see which.',
  escalations: 'Work has been overdue for some time and has been passed to you. Sign in to see it.',
  system: GENERIC,
};
