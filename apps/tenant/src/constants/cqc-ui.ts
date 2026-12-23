import type { CqcAssessmentStatus, CqcAssessmentType, CqcFrameworkKind, DomainResultStatus, FrameworkItemStatus, InspectionCategory, QuestionAnswer, RecurrenceFrequency } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

type Tone = StatusBadgeProps['tone'];

export const ASSESSMENT_STATUS_TONES: Record<CqcAssessmentStatus, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  PENDING_REVIEW: { tone: 'b', label: 'Pending review' },
  PENDING_APPROVAL: { tone: 'b', label: 'Pending approval' },
  APPROVED: { tone: 'g', label: 'Completed' },
  RETURNED: { tone: 'r', label: 'Returned' },
};

/** Kinds of inspection that can be set up. Initial is kept only to label older inspections. */
export const ASSESSMENT_TYPE_LABELS: Record<CqcAssessmentType, string> = { ONE_OFF_TRIAL: 'One-off trial', PERIODIC: 'Periodic', FOLLOW_UP: 'Follow-up', INITIAL: 'Initial' };
export const ASSESSMENT_TYPE_OPTIONS: Array<{ value: CqcAssessmentType; label: string }> = [
  { value: 'PERIODIC', label: 'Periodic' },
  { value: 'FOLLOW_UP', label: 'Follow-up' },
  { value: 'ONE_OFF_TRIAL', label: 'One-off trial' },
];
export const ASSESSMENT_TYPE_HINTS: Record<string, string> = {
  PERIODIC: 'Repeats on a schedule. A copy is made for each date, ready to start.',
  FOLLOW_UP: 'Checks that an improvement action worked. Choose the action it follows up.',
  ONE_OFF_TRIAL: 'A practice run with a lead only. It is not reviewed and does not count towards ratings.',
};

export const INSPECTION_CATEGORY_LABELS: Record<InspectionCategory, string> = { INTERNAL: 'Internal (one home)', CROSS_HOME: 'Cross-homes', ORGANISATION: 'Organisation-wide', EXTERNAL: 'External' };
export const INSPECTION_CATEGORY_OPTIONS = (Object.keys(INSPECTION_CATEGORY_LABELS) as InspectionCategory[]).map((value) => ({ value, label: INSPECTION_CATEGORY_LABELS[value] }));

export const RECURRENCE_LABELS: Record<RecurrenceFrequency, string> = { WEEKLY: 'week', MONTHLY: 'month', QUARTERLY: 'quarter', YEARLY: 'year' };
export const RECURRENCE_OPTIONS = (Object.keys(RECURRENCE_LABELS) as RecurrenceFrequency[]).map((value) => ({ value, label: `Every ${RECURRENCE_LABELS[value]}` }));

export const ANSWER_CHOICES: Array<{ value: QuestionAnswer; label: string }> = [
  { value: 'YES', label: 'Yes' },
  { value: 'NO', label: 'No' },
  { value: 'NOT_APPLICABLE', label: 'N/A' },
];

export const FRAMEWORK_KIND_OPTIONS: Array<{ value: CqcFrameworkKind; label: string }> = [
  { value: 'QUALITY_STATEMENTS', label: 'Quality Statements' },
  { value: 'KLOES', label: 'KLOEs' },
];

export const FRAMEWORK_KIND_LABELS: Record<CqcFrameworkKind, string> = { QUALITY_STATEMENTS: 'Quality statements', KLOES: 'KLOEs' };

export const ITEM_STATUS_TONES: Record<FrameworkItemStatus, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'a', label: 'Draft' },
  PUBLISHED: { tone: 'g', label: 'Published' },
  ARCHIVED: { tone: 'n', label: 'Archived' },
};

export const DOMAIN_RESULT_LABELS: Record<DomainResultStatus, string> = { RATED: 'Rated', INSUFFICIENT_EVIDENCE: 'Insufficient evidence', NOT_ASSESSED: 'Not assessed' };

export const EVIDENCE_STATUS_TONES: Record<string, { tone: Tone; label: string }> = {
  VERIFIED: { tone: 'g', label: 'Verified' },
  PENDING: { tone: 'a', label: 'Pending review' },
  REJECTED: { tone: 'r', label: 'Rejected' },
  EXPIRED: { tone: 'r', label: 'Expired' },
};

export const EVIDENCE_SUPPORT_LABELS: Record<string, string> = {
  ComplianceRequirement: 'Requirement', QualityStatement: 'Quality statement', Kloe: 'KLOE', Regulation: 'Regulation', Audit: 'Audit', CorrectiveAction: 'Improvement action', CqcAssessment: 'Inspection', InspectionOutcome: 'Inspection outcome',
};

export const REGULATORY_POSITION: Record<string, { tone: Tone; label: string }> = {
  COMPLIANT: { tone: 'g', label: 'Compliant' },
  GAPS: { tone: 'a', label: 'Gaps' },
  BREACH: { tone: 'r', label: 'Not compliant' },
  NOT_ASSESSED: { tone: 'n', label: 'Not assessed' },
};

/** Where an improvement action can say it came from when it is raised by hand. */
export const RAISE_SOURCE_OPTIONS = [
  { value: 'MANUAL', label: 'Raised by hand' },
  { value: 'CQC_ASSESSMENT', label: 'Mock inspection' },
  { value: 'INSPECTION', label: 'Inspection (official report)' },
  { value: 'AUDIT_FINDING', label: 'Audit' },
  { value: 'REGULATORY_BREACH', label: 'Regulatory breach' },
];

export const ACTION_SOURCE_LABELS: Record<string, string> = {
  AUDIT_FINDING: 'Audit', COMPLIANCE_REVIEW: 'Compliance review', INCIDENT: 'Incident', SAFEGUARDING: 'Safeguarding', RISK: 'Risk', COMPLAINT: 'Complaint',
  CQC_ASSESSMENT: 'Mock inspection', INSPECTION: 'Inspection', REGULATORY_BREACH: 'Regulatory breach', MANUAL: 'Raised by hand',
};

/** Where an uploaded piece of evidence came from. */
export const EVIDENCE_SOURCE_OPTIONS = ['Upload', 'Policies', 'Audits', 'Training', 'Inspection', 'Feedback', 'Other'].map((value) => ({ value, label: value }));

export const EVIDENCE_STATUS_OPTIONS = Object.entries(EVIDENCE_STATUS_TONES).map(([value, entry]) => ({ value, label: entry.label }));

export const EVIDENCE_ADD_MODE_OPTIONS = [{ value: 'upload', label: 'Upload a document' }, { value: 'record', label: 'Use an existing audit, policy, incident, complaint or course' }];

/** The longest description the server accepts for a piece of evidence. */
export const EVIDENCE_DESCRIPTION_MAX_CHARACTERS = 500;
