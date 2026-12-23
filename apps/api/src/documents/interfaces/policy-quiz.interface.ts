import type { PolicyQuizQuestionType } from '@growthplug-care/shared-types';

/** A stored question, with its answer. Only the service reads these; readers get PolicyQuizQuestionView. */
export interface StoredQuizQuestion {
  question: string;
  type: PolicyQuizQuestionType;
  options: string[];
  /** The right option or options. Empty for a TEXT question. */
  correctIndexes: number[];
  /** Typed answers that count as right. Empty for a choice question. */
  acceptedAnswers: string[];
  explanation: string;
}

/** The organisation's quiz settings as the writer and marker use them. */
export interface PolicyQuizSettingsInUse {
  /** Null follows the length of the policy. */
  questionCount: number | null;
  passPercent: number;
  /** The wording sent to the model: the instructions followed by the fixed safety and format rules. */
  instructions: string;
}
