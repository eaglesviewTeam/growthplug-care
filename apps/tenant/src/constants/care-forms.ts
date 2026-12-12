import { CARE_FORM_APPLICABILITY_LABELS, CARE_FORM_APPROVER_LABELS, CARE_FORM_STAGE_LABELS, CARE_FORM_STATUS_LABELS, CARE_QUESTION_TYPE_LABELS } from '@growthplug-care/shared-types';

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const FORM_STAGE_OPTIONS = options(CARE_FORM_STAGE_LABELS);
export const FORM_APPLICABILITY_OPTIONS = options(CARE_FORM_APPLICABILITY_LABELS);
export const QUESTION_TYPE_OPTIONS = options(CARE_QUESTION_TYPE_LABELS);
export const FORM_STATUS_OPTIONS = options(CARE_FORM_STATUS_LABELS);
export const FORM_STATUS_TONES = {
  DRAFT: { tone: 'a' as const, label: CARE_FORM_STATUS_LABELS.DRAFT },
  PUBLISHED: { tone: 'g' as const, label: CARE_FORM_STATUS_LABELS.PUBLISHED },
  HIDDEN: { tone: 'n' as const, label: CARE_FORM_STATUS_LABELS.HIDDEN },
};
export const EMPTY_NEW_FORM = { name: '', categoryId: '', description: '', stages: ['ASSESSMENT'] as string[], applicability: 'EVERY_RESIDENT', approvalRequired: true, approverType: 'MANAGER', approverId: '' };
export const FORM_APPROVER_OPTIONS = options(CARE_FORM_APPROVER_LABELS);
export const DEFAULT_FORMS_EXPLANATION = 'Adds GrowthPlug’s ready-made forms, such as pre-admission and falls risk, to your company forms so every care home can use them. Forms you already have are left as they are.';
