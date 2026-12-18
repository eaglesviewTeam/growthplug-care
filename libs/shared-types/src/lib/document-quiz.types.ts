/**
 * Questions in a policy quiz grow with the policy: 20 for a policy up to 3,000 characters (about a page), then 5 more for
 * each further 3,000, up to 50. The share that must be right to earn the badge is the same for every length.
 */
export const POLICY_QUIZ_MIN_QUESTIONS = 20;
export const POLICY_QUIZ_MAX_QUESTIONS = 50;
export const POLICY_QUIZ_CHARACTERS_PER_STEP = 3000;
export const POLICY_QUIZ_QUESTIONS_PER_STEP = 5;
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

/** How many questions a policy of this many characters gets. */
export function policyQuizQuestionCount(textLength: number): number {
  const steps = Math.max(0, Math.floor((textLength - POLICY_QUIZ_CHARACTERS_PER_STEP) / POLICY_QUIZ_CHARACTERS_PER_STEP));
  return Math.min(POLICY_QUIZ_MAX_QUESTIONS, POLICY_QUIZ_MIN_QUESTIONS + steps * POLICY_QUIZ_QUESTIONS_PER_STEP);
}

/** A question with its answer, for a manager checking what staff were asked. */
export interface PolicyQuizReviewQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PolicyQuizReviewAttempt {
  id: string;
  userName: string;
  takenAt: string;
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  /** The option chosen for each question, in order. */
  answers: number[];
}

export interface PolicyQuizReviewVersion {
  versionId: string;
  versionLabel: string;
  isCurrent: boolean;
  /** Which model wrote the questions. */
  provider: string;
  createdAt: string;
  questions: PolicyQuizReviewQuestion[];
  attempts: PolicyQuizReviewAttempt[];
}

/** Every version of a policy that has a quiz, with each attempt made on it. */
export interface PolicyQuizReview {
  versions: PolicyQuizReviewVersion[];
}

export interface SubmitPolicyQuizInput {
  /** The index of the option chosen for each question, in order. */
  answers: number[];
}
