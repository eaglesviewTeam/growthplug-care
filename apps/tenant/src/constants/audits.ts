import { AUDIT_ANSWER_TYPES, COMPLIANCE_FREQUENCIES, type AuditAnswerType, type AuditTemplateType, type AuditType } from '@growthplug-care/shared-types';
import { humanise } from '@growthplug-care/shared-ui';

export const ANSWER_TYPE_LABELS: Record<AuditAnswerType, string> = {
  YES_NO: 'Yes / No',
  COMPLIANT_NON_COMPLIANT: 'Compliant / Not compliant',
  PASS_FAIL: 'Pass / Fail',
  YES_NO_NA: 'Yes / No / Not applicable',
  SINGLE_CHOICE: 'Pick one from a list',
  MULTIPLE_CHOICE: 'Pick several from a list',
  NUMBER: 'A number',
  TEXT: 'Free text',
  DATE: 'A date',
  FILE: 'Upload a file or photo',
  RATING_SCALE: 'A rating from 1 to 5',
  SIGNATURE: 'A signature',
};

export const ANSWER_TYPE_OPTIONS = AUDIT_ANSWER_TYPES.map((value) => ({ value, label: ANSWER_TYPE_LABELS[value] }));

export const AUDIT_FREQUENCY_OPTIONS = COMPLIANCE_FREQUENCIES.map((value) => ({ value, label: value === 'AD_HOC' ? 'Once only' : humanise(value) }));

export const FINDING_TONES: Record<string, 'g' | 'a' | 'r' | 'b' | 'n'> = { LOW: 'g', MEDIUM: 'b', HIGH: 'a', CRITICAL: 'r' };

export const AUDIT_TYPE_LABELS: Record<AuditType, string> = { INTERNAL: 'Internal', EXTERNAL: 'External' };
export const AUDIT_TYPE_OPTIONS = (Object.keys(AUDIT_TYPE_LABELS) as AuditType[]).map((value) => ({ value, label: AUDIT_TYPE_LABELS[value] }));
export const AUDIT_TEMPLATE_TYPE_LABELS: Record<AuditTemplateType, string> = { ANY: 'Internal or external', INTERNAL: 'Internal audits', EXTERNAL: 'External audits' };
export const AUDIT_TEMPLATE_TYPE_OPTIONS = (Object.keys(AUDIT_TEMPLATE_TYPE_LABELS) as AuditTemplateType[]).map((value) => ({ value, label: AUDIT_TEMPLATE_TYPE_LABELS[value] }));

/** Wording for each audit tab, so the three tabs share one list. */
export const AUDIT_LIST_COPY: Record<'ALL' | AuditType, { title: string; subtitle: string; schedule: string }> = {
  ALL: { title: 'Audit register', subtitle: 'Every internal and external audit: who carries it out, when it is due and how it scored.', schedule: 'Schedule an audit' },
  INTERNAL: { title: 'Internal audits', subtitle: 'Audits your own staff carry out, such as medicines, care plans and walkarounds.', schedule: 'Schedule an internal audit' },
  EXTERNAL: { title: 'External audits', subtitle: 'Audits by an outside body, such as a pharmacy, the fire service or a commissioner.', schedule: 'Schedule an external audit' },
};
