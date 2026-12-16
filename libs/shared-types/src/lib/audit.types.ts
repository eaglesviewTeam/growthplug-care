import type { AuditTemplateType, AuditType } from './compliance-feedback.types';
import type { CorrectiveActionStatsSummary, LinkedActionView } from './corrective-action.types';
import type { ComplianceFrequency, RiskLevel } from './enums.types';

export const AUDIT_ANSWER_TYPES = [
  'YES_NO',
  'COMPLIANT_NON_COMPLIANT',
  'PASS_FAIL',
  'YES_NO_NA',
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'NUMBER',
  'TEXT',
  'DATE',
  'FILE',
  'RATING_SCALE',
  'SIGNATURE',
] as const;
export type AuditAnswerType = (typeof AUDIT_ANSWER_TYPES)[number];

/** Types whose answer earns points. The rest only capture information. */
export const SCORED_ANSWER_TYPES: AuditAnswerType[] = ['YES_NO', 'COMPLIANT_NON_COMPLIANT', 'PASS_FAIL', 'YES_NO_NA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'RATING_SCALE'];
/** A rating runs from 1 to this value; 1 earns no points and the top value earns them all. */
export const RATING_SCALE_MAX = 5;
export const RATING_SCALE_LABELS: Record<number, string> = { 1: 'Poor', 2: 'Weak', 3: 'Acceptable', 4: 'Good', 5: 'Excellent' };
/** Question types a later question can depend on: the answer has to be one of a known set of values. */
export const CONDITION_ANSWER_TYPES: AuditAnswerType[] = ['YES_NO', 'COMPLIANT_NON_COMPLIANT', 'PASS_FAIL', 'YES_NO_NA', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'RATING_SCALE'];
/** A drawn signature is stored as a small PNG data URL; this caps its length. */
export const SIGNATURE_MAX_LENGTH = 60_000;
export const SIGNATURE_PREFIX = 'data:image/png;base64,';
export const CHOICE_ANSWER_TYPES: AuditAnswerType[] = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

/** The fixed values for the simple answer types: [value, label, score]. */
export const FIXED_ANSWER_OPTIONS: Partial<Record<AuditAnswerType, Array<{ value: string; label: string; score: number | null }>>> = {
  YES_NO: [{ value: 'YES', label: 'Yes', score: 1 }, { value: 'NO', label: 'No', score: 0 }],
  COMPLIANT_NON_COMPLIANT: [{ value: 'COMPLIANT', label: 'Compliant', score: 1 }, { value: 'NON_COMPLIANT', label: 'Not compliant', score: 0 }],
  PASS_FAIL: [{ value: 'PASS', label: 'Pass', score: 1 }, { value: 'FAIL', label: 'Fail', score: 0 }],
  YES_NO_NA: [{ value: 'YES', label: 'Yes', score: 1 }, { value: 'NO', label: 'No', score: 0 }, { value: 'NA', label: 'Not applicable', score: null }],
};

export const AUDIT_STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED', 'RETURNED', 'CANCELLED'] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];
export const AUDIT_TEMPLATE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type AuditTemplateStatus = (typeof AUDIT_TEMPLATE_STATUSES)[number];
export type AuditResult = 'PASS' | 'FAIL';

export interface AuditChoiceOption {
  label: string;
  /** 0 to 100: how much of the question's points this choice earns. */
  score: number;
}

/** Show a question only when an earlier question was answered with this value. */
export interface AuditVisibilityCondition {
  questionId: string;
  value: string;
}

export interface AuditQuestionView {
  id: string;
  sectionId: string;
  text: string;
  guidance: string | null;
  answerType: AuditAnswerType;
  required: boolean;
  weight: number;
  isCritical: boolean;
  evidenceRequired: boolean;
  commentRequiredOnFail: boolean;
  triggersFinding: boolean;
  options: AuditChoiceOption[] | null;
  visibleWhen: AuditVisibilityCondition | null;
}

export interface AuditSectionView {
  id: string;
  title: string;
  questions: AuditQuestionView[];
}

export interface AuditTemplateSummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: string | null;
  version: number;
  status: AuditTemplateStatus;
  passMark: number;
  auditType: AuditTemplateType;
  questionCount: number;
  auditCount: number;
  publishedAt: string | null;
  updatedAt: string;
}

export interface AuditTemplateView extends AuditTemplateSummary {
  serviceType: string | null;
  effectiveDate: string | null;
  reviewDate: string | null;
  sections: AuditSectionView[];
}

export interface AuditSummary {
  id: string;
  reference: string;
  title: string;
  templateId: string;
  templateName: string;
  careHomeId: string;
  careHomeName: string;
  auditorId: string;
  auditorName: string;
  scheduledDate: string;
  dueDate: string;
  priority: RiskLevel;
  frequency: ComplianceFrequency;
  status: AuditStatus;
  score: number | null;
  result: AuditResult | null;
  criticalFailures: number;
  isOverdue: boolean;
  findingCount: number;
  auditType: AuditType;
  externalBody: string | null;
}

/** The people holding a role in one home, used to pick auditors by role. */
export interface AuditRoleHolders {
  careHomeId: string;
  careHomeName: string;
  people: Array<{ id: string; name: string }>;
}

export interface AuditAnswerView {
  questionId: string;
  value: string | null;
  score: number | null;
  comment: string | null;
  evidenceIds: string[];
  /** Web links given as evidence. */
  evidenceUrls: AuditEvidenceUrl[];
}

export interface AuditEvidenceUrl {
  title: string;
  url: string;
}

export interface AuditFindingView {
  id: string;
  reference: string;
  questionId: string;
  title: string;
  description: string | null;
  severity: RiskLevel;
  careHomeId: string;
  auditId: string;
  auditReference?: string;
  careHomeName?: string;
  createdAt: string;
  /** Corrective actions raised for this finding. */
  actions: LinkedActionView[];
}

export interface AuditDetail extends AuditSummary {
  scope: string | null;
  instructions: string | null;
  passMark: number;
  startedAt: string | null;
  submittedAt: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  decisionComments: string | null;
  sections: AuditSectionView[];
  answers: AuditAnswerView[];
  findings: AuditFindingView[];
  /** The earlier audit this one retakes or follows, so a topic's history stays together. */
  followsAudit: { id: string; reference: string; title: string } | null;
  /** Audits scheduled after this one as a retake or a next round. */
  followUps: Array<{ id: string; reference: string; status: AuditStatus; scheduledDate: string }>;
  /** What the viewer may do right now, decided by the server. */
  permissions: { canConduct: boolean; canDecide: boolean; canManage: boolean; canRetake: boolean; canScheduleNext: boolean };
}

export interface AuditStatsSummary {
  scheduled: number;
  inProgress: number;
  overdue: number;
  awaitingReview: number;
  failed: number;
  openFindings: number;
}
