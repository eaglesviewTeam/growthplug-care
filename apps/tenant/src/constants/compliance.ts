import { COMPLIANCE_FREQUENCIES, COMPLIANCE_SOURCES } from '@growthplug-care/shared-types';
import { humanise } from '@growthplug-care/shared-ui';

export const FREQUENCY_OPTIONS = COMPLIANCE_FREQUENCIES.map((value) => ({ value, label: value === 'AD_HOC' ? 'When needed' : humanise(value) }));

export const SOURCE_OPTIONS = COMPLIANCE_SOURCES.map((value) => ({ value, label: value === 'CQC' ? 'CQC' : humanise(value) }));

export const APPLICABILITY_OPTIONS = [
  { value: 'ORGANISATION', label: 'Every care home' },
  { value: 'REGION', label: 'Whole regions' },
  { value: 'CARE_HOME', label: 'Chosen care homes' },
];

/** Outcomes a reviewer can record. "Not assessed" and "Under review" are system states. */
export const REVIEW_OUTCOMES = [
  { value: 'COMPLIANT', label: 'Compliant', hint: 'We meet this requirement and can prove it.' },
  { value: 'PARTIALLY_COMPLIANT', label: 'Partly compliant', hint: 'Some of it is in place; something is missing.' },
  { value: 'NON_COMPLIANT', label: 'Not compliant', hint: 'We do not currently meet this requirement.' },
  { value: 'NOT_APPLICABLE', label: 'Does not apply', hint: 'This requirement does not apply to this home.' },
];

export const OUTCOMES_NEEDING_COMMENT = ['PARTIALLY_COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE'];

export const ACCEPTED_FILE_TYPES = '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.webp';

export const APPROVAL_SOURCE_LABELS: Record<string, string> = {
  COMPLIANCE_REGISTER: 'Compliance Register',
  CQC_ASSESSMENT: 'CQC Assessment',
  EVIDENCE_REVIEW: 'Evidence Review',
  IMPROVEMENT_ACTION: 'Improvement Action',
};

export const FRAMEWORK_MODE_LABELS: Record<string, string> = {
  QUALITY_STATEMENTS: 'Quality Statements',
  KLOES: 'KLOEs',
  BOTH: 'Quality Statements and KLOEs',
};
