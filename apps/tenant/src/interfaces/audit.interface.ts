import type { AuditAnswerType, AuditChoiceOption, AuditTemplateType } from '@growthplug-care/shared-types';

/** A question as edited in the builder. `key` is local, so unsaved questions can be moved and removed. */
export interface QuestionDraft {
  key: string;
  text: string;
  guidance: string;
  answerType: AuditAnswerType;
  required: boolean;
  weight: number;
  isCritical: boolean;
  evidenceRequired: boolean;
  commentRequiredOnFail: boolean;
  triggersFinding: boolean;
  options: AuditChoiceOption[];
  /** Local key of the earlier question this one depends on, and the answer that reveals it. Empty means always shown. */
  visibleWhenKey: string;
  visibleWhenValue: string;
}

export interface SectionDraft {
  key: string;
  title: string;
  questions: QuestionDraft[];
}

export interface TemplateDraft {
  name: string;
  description: string;
  category: string;
  passMark: number;
  auditType: AuditTemplateType;
  sections: SectionDraft[];
}

/** What the auditor has entered for one question. */
export interface AnswerDraft {
  value: string;
  comment: string;
  evidenceIds: string[];
  /** Web links given as evidence. */
  evidenceUrls: Array<{ title: string; url: string }>;
}

/** An earlier question a later one can depend on, as offered in the builder. */
export interface ConditionTarget {
  key: string;
  number: number;
  text: string;
  answerType: AuditAnswerType;
  options: AuditChoiceOption[];
}
