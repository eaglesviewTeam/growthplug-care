/**
 * Questions in a policy quiz grow with the policy: 20 for a policy up to 3,000 characters (about a page), then 5 more for
 * each further 3,000, up to 50. The share that must be right to earn the badge is the same for every length.
 */
export const POLICY_QUIZ_MIN_QUESTIONS = 20;
export const POLICY_QUIZ_MAX_QUESTIONS = 50;
export const POLICY_QUIZ_CHARACTERS_PER_STEP = 3000;
export const POLICY_QUIZ_QUESTIONS_PER_STEP = 5;
/** Choice questions have 3 to 5 options, lettered A to E. */
export const POLICY_QUIZ_MIN_OPTIONS = 3;
export const POLICY_QUIZ_MAX_OPTIONS = 5;
export const POLICY_QUIZ_OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;
/** The share that must be right to pass. A person keeps trying, with new questions each time, until they reach it. */
export const POLICY_QUIZ_PASS_PERCENT = 90;
export const POLICY_QUIZ_TEXT_ANSWER_MAX_LENGTH = 200;

/** SINGLE: one right option. MULTIPLE: choose all that apply. YES_NO: true or false. TEXT: type a short answer. */
export const POLICY_QUIZ_QUESTION_TYPES = ['SINGLE', 'MULTIPLE', 'YES_NO', 'TEXT'] as const;
export type PolicyQuizQuestionType = (typeof POLICY_QUIZ_QUESTION_TYPES)[number];

/** One answer: an option index (SINGLE, YES_NO), several option indexes (MULTIPLE), typed words (TEXT), or nothing. */
export type PolicyQuizAnswer = number | number[] | string | null;

/** A question as the reader sees it: the right answer is never sent. */
export interface PolicyQuizQuestionView {
  question: string;
  type: PolicyQuizQuestionType;
  /** Empty for a TEXT question; Yes and No for YES_NO. */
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
  /** Which try this was for this policy, counting from 1. */
  attemptNumber: number;
}

/** How many questions a policy of this many characters gets. */
export function policyQuizQuestionCount(textLength: number): number {
  const steps = Math.max(0, Math.floor((textLength - POLICY_QUIZ_CHARACTERS_PER_STEP) / POLICY_QUIZ_CHARACTERS_PER_STEP));
  return Math.min(POLICY_QUIZ_MAX_QUESTIONS, POLICY_QUIZ_MIN_QUESTIONS + steps * POLICY_QUIZ_QUESTIONS_PER_STEP);
}

/** A question with its answer, for a manager checking what staff were asked. */
export interface PolicyQuizReviewQuestion {
  question: string;
  type: PolicyQuizQuestionType;
  options: string[];
  /** The right option or options; empty for a TEXT question. */
  correctIndexes: number[];
  /** The typed answers that count as right; empty for a choice question. */
  acceptedAnswers: string[];
  explanation: string;
}

export interface PolicyQuizReviewAttempt {
  id: string;
  attemptNumber: number;
  takenAt: string;
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  /** What was answered for each question, in order. */
  answers: PolicyQuizAnswer[];
}

/** The questions AI wrote for one person, and how they answered. */
export interface PolicyQuizReviewSet {
  id: string;
  userName: string;
  /** The job title and roles the questions were tailored to. */
  audience: string;
  /** Which model wrote the questions. */
  provider: string;
  createdAt: string;
  questions: PolicyQuizReviewQuestion[];
  /** The latest answers given to this set; null until the person has answered. */
  attempt: PolicyQuizReviewAttempt | null;
}

export interface PolicyQuizReviewVersion {
  versionId: string;
  versionLabel: string;
  isCurrent: boolean;
  sets: PolicyQuizReviewSet[];
}

/** Every version of a policy that has had quizzes written, with each person's own set of questions. */
export interface PolicyQuizReview {
  versions: PolicyQuizReviewVersion[];
}

export interface SubmitPolicyQuizInput {
  /** The answer to each question, in order. */
  answers: PolicyQuizAnswer[];
}
