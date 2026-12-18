/** Questions in a policy quiz, and the share of them that must be right to earn the badge. */
export const POLICY_QUIZ_QUESTION_COUNT = 5;
export const POLICY_QUIZ_OPTION_COUNT = 4;
export const POLICY_QUIZ_PASS_PERCENT = 80;

/** A question as the reader sees it: the right answer is never sent. */
export interface PolicyQuizQuestionView {
  question: string;
  options: string[];
}

export interface PolicyQuizView {
  questions: PolicyQuizQuestionView[];
  passPercent: number;
  /** Which model wrote the questions, for example `gemini:gemini-2.5-flash`. */
  provider: string;
}

export interface PolicyQuizFeedback {
  correct: boolean;
  /** Why the right answer is right; shown only for a question the person got wrong. */
  explanation: string | null;
}

export interface PolicyQuizResult {
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  passPercent: number;
  feedback: PolicyQuizFeedback[];
  /** True when this attempt earned the badge for the first time. */
  badgeEarned: boolean;
}

export interface SubmitPolicyQuizInput {
  /** The index of the option chosen for each question, in order. */
  answers: number[];
}
