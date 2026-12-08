import type { CorrectiveActionSource } from './corrective-action.types';

// ── Feedback: who gave it, how it arrived, and what the complaint form asks ──

export const FEEDBACK_PROVIDER_TYPES = ['Resident', 'Family member or friend', 'Visitor', 'Health or social care professional', 'Member of staff', 'Anonymous', 'Other'] as const;
export const FEEDBACK_CHANNELS = ['In person', 'Phone', 'Email', 'Letter or card', 'Online review', 'Survey', 'Social media', 'Other'] as const;
export const COMPLIMENT_NATURES = ['Care and kindness', 'Staff member or team', 'Food and dining', 'Activities and social life', 'Environment and cleanliness', 'Communication', 'End of life care', 'Other'] as const;
export const ACKNOWLEDGEMENT_METHODS = ['Email', 'Verbal', 'Written', 'Other'] as const;

/** Yes, no, or still being worked out. */
export const DUTY_OF_CANDOUR_ANSWERS = ['YES', 'NO', 'UNDER_ASSESSMENT'] as const;
export type DutyOfCandourAnswer = (typeof DUTY_OF_CANDOUR_ANSWERS)[number];
export const NOTIFIABLE_ANSWERS = ['YES', 'NO', 'NOT_APPLICABLE', 'UNDER_ASSESSMENT'] as const;
export type NotifiableAnswer = (typeof NOTIFIABLE_ANSWERS)[number];
export const RESOLVED_ANSWERS = ['YES', 'NO', 'PARTIALLY'] as const;
export type ResolvedAnswer = (typeof RESOLVED_ANSWERS)[number];

export const ANSWER_LABELS: Record<string, string> = { YES: 'Yes', NO: 'No', UNDER_ASSESSMENT: 'Under assessment', NOT_APPLICABLE: 'Not applicable', PARTIALLY: 'Partially' };

export interface ComplimentSummary {
  id: string;
  reference: string;
  careHomeId: string;
  careHomeName: string;
  providerType: string;
  providerName: string | null;
  receivedAt: string;
  nature: string;
  details: string;
  receivedByName: string;
  staffNames: string[];
  shareWithTeam: boolean | null;
  staffRecognition: boolean | null;
  acknowledged: boolean;
  sharedAt: string | null;
}

export interface ComplimentDetail extends ComplimentSummary {
  providerContact: string | null;
  residentId: string | null;
  residentName: string | null;
  receivedById: string;
  channel: string;
  actionsTaken: string | null;
  staffIds: string[];
  acknowledgedAt: string | null;
  acknowledgementMethod: string | null;
  createdAt: string;
}

// ── Lessons learned ──

export const LESSON_SOURCE_GROUPS = ['INSPECTION', 'AUDIT', 'FEEDBACK', 'OTHER'] as const;
export type LessonSourceGroup = (typeof LESSON_SOURCE_GROUPS)[number];
export const LESSON_SHARE_SCOPES = ['HOME', 'ALL_HOMES'] as const;
export type LessonShareScope = (typeof LESSON_SHARE_SCOPES)[number];
export const LESSON_STATUSES = ['DRAFT', 'SHARED'] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];

export interface LessonLearnedView {
  id: string;
  reference: string;
  careHomeId: string | null;
  careHomeName: string | null;
  title: string;
  whatHappened: string;
  whatWeLearned: string;
  whatWeWillChange: string | null;
  sourceGroup: LessonSourceGroup;
  correctiveActionId: string | null;
  sourceReference: string | null;
  sourceTitle: string | null;
  shareScope: LessonShareScope;
  status: LessonStatus;
  ownerId: string;
  ownerName: string;
  sharedAt: string | null;
  createdAt: string;
}

// ── Action Center ──

/** The Action Center tabs, each showing the actions raised from one part of Compliance. */
export const ACTION_SOURCE_GROUPS: Record<Exclude<LessonSourceGroup, 'OTHER'>, CorrectiveActionSource[]> = {
  INSPECTION: ['CQC_ASSESSMENT', 'INSPECTION', 'REGULATORY_BREACH', 'COMPLIANCE_REVIEW'],
  AUDIT: ['AUDIT_FINDING'],
  FEEDBACK: ['COMPLAINT', 'INCIDENT', 'SAFEGUARDING'],
};

/** Which group an action belongs to, from where it came from. */
export function actionSourceGroup(source: CorrectiveActionSource): LessonSourceGroup {
  for (const [group, sources] of Object.entries(ACTION_SOURCE_GROUPS)) if (sources.includes(source)) return group as LessonSourceGroup;
  return 'OTHER';
}

// ── Audits ──

export const AUDIT_TYPES = ['INTERNAL', 'EXTERNAL'] as const;
export type AuditType = (typeof AUDIT_TYPES)[number];
/** A template can be meant for one kind of audit, or for either. */
export const AUDIT_TEMPLATE_TYPES = ['ANY', 'INTERNAL', 'EXTERNAL'] as const;
export type AuditTemplateType = (typeof AUDIT_TEMPLATE_TYPES)[number];
