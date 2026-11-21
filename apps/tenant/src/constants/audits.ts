import { AUDIT_ANSWER_TYPES, COMPLIANCE_FREQUENCIES, type AuditAnswerType } from '@growthplug-care/shared-types';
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
