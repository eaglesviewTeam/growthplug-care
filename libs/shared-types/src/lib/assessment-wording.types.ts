import type { AssessmentDefinition, AssessmentType } from './care.types';

/**
 * Wording a home may change on an assessment tool. Only words: the points, the score bands and the review
 * intervals stay in code, so a result is worked out the same way whatever the wording says.
 */
export interface AssessmentWording {
  description?: string;
  /** By question id. Options are listed in the same order as the built-in ones and must have the same count. */
  questions?: Record<string, { label?: string; options?: string[] }>;
}

export const WORDING_LIMITS = { description: 500, question: 200, option: 120 } as const;

/** One tool as the wording screen shows it: the words in use beside the built-in words. */
export interface AssessmentWordingView {
  type: AssessmentType;
  label: string;
  freeForm: boolean;
  description: string;
  defaultDescription: string;
  isCustomised: boolean;
  questions: {
    id: string;
    label: string;
    defaultLabel: string;
    options: { label: string; defaultLabel: string; points: number }[];
  }[];
}

export type AssessmentWordingDefinition = Pick<AssessmentDefinition, 'description' | 'questions'>;
