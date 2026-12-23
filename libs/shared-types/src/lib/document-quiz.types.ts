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
  /** Seconds already used when the questions were sent, so a reopened quiz carries on timing from where it was. */
  elapsedSeconds: number;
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
  /** How long the quiz took, from first seeing the questions to sending the answers. */
  durationSeconds: number;
  /** What to read again, based on the answers. */
  report: PolicyQuizReport;
}

/** One part of the policy a person should go back to. */
export interface PolicyQuizReportSection {
  /** The section or topic of the policy, for example "Hand hygiene". */
  topic: string;
  /** Why: what was missed in this part. */
  reason: string;
}

/** The short report at the end of a quiz: how it went and which parts of the policy to read again. */
export interface PolicyQuizReport {
  summary: string;
  /** Empty when everything was right. */
  sections: PolicyQuizReportSection[];
  /** "ai" when the model wrote it; "answers" when it was worked out from the wrong answers alone. */
  source: 'ai' | 'answers';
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
  /** Seconds from first seeing the questions to sending the answers; null for tries made before timing began. */
  durationSeconds: number | null;
  /** What was answered for each question, in order. */
  answers: PolicyQuizAnswer[];
  report: PolicyQuizReport | null;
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

/** One question a person got wrong, in their quiz history. */
export interface PolicyQuizHistoryMiss {
  question: string;
  /** What the person answered, in words; "No answer" when left empty. */
  yourAnswer: string;
  /** Why the right answer is right. */
  explanation: string | null;
}

/** One of a person's tries at a policy quiz. */
export interface PolicyQuizHistoryEntry {
  id: string;
  documentId: string;
  documentTitle: string;
  versionLabel: string;
  attemptNumber: number;
  takenAt: string;
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  /** The pass mark that applied on the day. */
  passPercent: number;
  durationSeconds: number | null;
  misses: PolicyQuizHistoryMiss[];
  report: PolicyQuizReport | null;
}

/** How an organisation sets up its policy quizzes. */
export const POLICY_QUIZ_SETTINGS_MIN_QUESTIONS = 5;
export const POLICY_QUIZ_SETTINGS_MIN_PASS_PERCENT = 50;
export const POLICY_QUIZ_PROMPT_MIN_LENGTH = 40;
export const POLICY_QUIZ_PROMPT_MAX_LENGTH = 4000;

export interface PolicyQuizSettingsView {
  /** Null means the number follows the length of each policy, from 20 to 50. */
  questionCount: number | null;
  passPercent: number;
  /** What the quiz writer is told. The organisation's own wording, or GrowthPlug's when it has not changed it. */
  prompt: string;
  /** True when the organisation has written its own wording. */
  isCustomPrompt: boolean;
  /** GrowthPlug's own wording, so it can be shown and restored. */
  defaultPrompt: string;
  defaultPassPercent: number;
}

export interface UpdatePolicyQuizSettingsInput {
  /** Null to follow the length of each policy. */
  questionCount: number | null;
  passPercent: number;
  /** Null (or the default wording) to use GrowthPlug's wording. */
  prompt: string | null;
}
