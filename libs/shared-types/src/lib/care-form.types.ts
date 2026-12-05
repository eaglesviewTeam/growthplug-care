/** The stages of a resident's care journey that a form can belong to, in order. */
export const CARE_FORM_STAGES = ['PRE_ADMISSION', 'ADMISSION', 'PERSONAL_INFORMATION', 'MEDICAL_HISTORY', 'MEDICATION', 'ASSESSMENT'] as const;
export type CareFormStage = (typeof CARE_FORM_STAGES)[number];
export const CARE_FORM_STAGE_LABELS: Record<CareFormStage, string> = {
  PRE_ADMISSION: 'Pre-admission assessment',
  ADMISSION: 'Initial admission assessment',
  PERSONAL_INFORMATION: 'Personal information',
  MEDICAL_HISTORY: 'Medical history and diagnosis',
  MEDICATION: 'Medication information',
  ASSESSMENT: 'Assessment areas',
};

export const CARE_QUESTION_TYPES = ['SHORT_TEXT', 'LONG_TEXT', 'NUMBER', 'DATE', 'YES_NO', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE'] as const;
export type CareQuestionType = (typeof CARE_QUESTION_TYPES)[number];
export const CARE_QUESTION_TYPE_LABELS: Record<CareQuestionType, string> = {
  SHORT_TEXT: 'Short answer',
  LONG_TEXT: 'Long answer',
  NUMBER: 'Number',
  DATE: 'Date',
  YES_NO: 'Yes or no',
  SINGLE_CHOICE: 'Choose one',
  MULTIPLE_CHOICE: 'Choose any',
};

/** Whether a form is expected for every resident, or only for those it is switched on for. */
export const CARE_FORM_APPLICABILITIES = ['EVERY_RESIDENT', 'WHEN_SELECTED'] as const;
export type CareFormApplicability = (typeof CARE_FORM_APPLICABILITIES)[number];
export const CARE_FORM_APPLICABILITY_LABELS: Record<CareFormApplicability, string> = {
  EVERY_RESIDENT: 'Every resident',
  WHEN_SELECTED: 'Only residents it is switched on for',
};

export const CARE_FORM_STATUSES = ['DRAFT', 'PUBLISHED', 'HIDDEN'] as const;
export type CareFormStatus = (typeof CARE_FORM_STATUSES)[number];
export const CARE_FORM_STATUS_LABELS: Record<CareFormStatus, string> = { DRAFT: 'Not published', PUBLISHED: 'In use', HIDDEN: 'Switched off' };

export const CARE_FORM_LIMITS = { sections: 20, questionsPerSection: 40, options: 30, label: 300, shortAnswer: 300, longAnswer: 6000 } as const;

export interface CareQuestion {
  id: string;
  label: string;
  help?: string;
  type: CareQuestionType;
  required: boolean;
  options?: string[];
  /** Ask only when an earlier question was answered this way. Yes/no answers are written "Yes" or "No". */
  showWhen?: { questionId: string; equals: string } | null;
}

/** A sub-form: a titled group of questions. */
export interface CareFormSection {
  id: string;
  title: string;
  questions: CareQuestion[];
}

export interface CareFormDefinition {
  sections: CareFormSection[];
}

export type CareFormAnswer = string | number | boolean | string[];
export type CareFormAnswers = Record<string, CareFormAnswer>;

export interface CareFormCategoryView {
  id: string;
  name: string;
  careHomeId: string | null;
  sortOrder: number;
  formCount: number;
}

export interface CareFormSummary {
  id: string;
  key: string;
  name: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  stage: CareFormStage;
  applicability: CareFormApplicability;
  status: CareFormStatus;
  version: number;
  careHomeId: string | null;
  careHomeName: string | null;
  questionCount: number;
  hasUnpublishedChanges: boolean;
  updatedAt: string;
}

export interface CareFormDetail extends CareFormSummary {
  draft: CareFormDefinition;
  permissions: { canEdit: boolean; canCustomise: boolean; canRemove: boolean };
}

export interface CareFormDefault {
  key: string;
  name: string;
  category: string;
  stage: CareFormStage;
  applicability: CareFormApplicability;
  definition: CareFormDefinition;
}
