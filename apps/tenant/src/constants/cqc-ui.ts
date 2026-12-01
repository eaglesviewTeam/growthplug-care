import type { CqcAssessmentStatus, CqcAssessmentType, CqcFrameworkKind, DomainResultStatus, FrameworkItemStatus } from '@growthplug-care/shared-types';
import type { StatusBadgeProps } from '@growthplug-care/shared-ui';

type Tone = StatusBadgeProps['tone'];

export const ASSESSMENT_STATUS_TONES: Record<CqcAssessmentStatus, { tone: Tone; label: string }> = {
  DRAFT: { tone: 'n', label: 'Draft' },
  IN_PROGRESS: { tone: 'a', label: 'In progress' },
  PENDING_REVIEW: { tone: 'b', label: 'Pending review' },
  APPROVED: { tone: 'g', label: 'Completed' },
  RETURNED: { tone: 'r', label: 'Returned' },
};

export const ASSESSMENT_TYPE_OPTIONS: Array<{ value: CqcAssessmentType; label: string }> = [
  { value: 'INITIAL', label: 'Initial' },
  { value: 'PERIODIC', label: 'Periodic' },
  { value: 'FOLLOW_UP', label: 'Follow-up' },
];

export const FRAMEWORK_KIND_OPTIONS: Array<{ value: CqcFrameworkKind; label: string }> = [
  { value: 'QUALITY_STATEMENTS', label: 'Quality Statements' },
  { value: 'KLOES', label: 'KLOEs' },
];

export const FRAMEWORK_KIND_LABELS: Record<CqcFrameworkKind, string> = { QUALITY_STATEMENTS: 'Quality Statements', KLOES: 'KLOEs' };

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
  ComplianceRequirement: 'Requirement', QualityStatement: 'Quality statement', Kloe: 'KLOE', Regulation: 'Regulation', Audit: 'Audit', CorrectiveAction: 'Improvement action',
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
  { value: 'CQC_ASSESSMENT', label: 'CQC assessment' },
  { value: 'INSPECTION', label: 'Inspection' },
  { value: 'REGULATORY_BREACH', label: 'Regulatory breach' },
];

export const ACTION_SOURCE_LABELS: Record<string, string> = {
  AUDIT_FINDING: 'Audit', COMPLIANCE_REVIEW: 'Compliance review', INCIDENT: 'Incident', SAFEGUARDING: 'Safeguarding', RISK: 'Risk', COMPLAINT: 'Complaint',
  CQC_ASSESSMENT: 'CQC assessment', INSPECTION: 'Inspection', REGULATORY_BREACH: 'Regulatory breach', MANUAL: 'Raised by hand',
};
