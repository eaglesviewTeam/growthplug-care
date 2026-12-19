import {
  POLICY_QUIZ_MAX_OPTIONS, POLICY_QUIZ_MIN_OPTIONS, POLICY_QUIZ_TEXT_ANSWER_MAX_LENGTH,
  type PolicyQuizAnswer, type PolicyQuizFeedback, type PolicyQuizQuestionType, type PolicyQuizQuestionView,
} from '@growthplug-care/shared-types';
import { wrapUntrusted } from '../../assistant/helpers/prompt.helper';
import { QUIZ_SOURCE_TEXT_LIMIT } from '../constants/policy-quiz.constants';
import type { StoredQuizQuestion } from '../interfaces/policy-quiz.interface';
import type { PolicyQuizGenerated } from '../schemas/policy-quiz.schema';

/** About half single choice, a fifth choose-all-that-apply, and the rest split between yes or no and typed answers. */
export function questionMix(questionCount: number): Record<PolicyQuizQuestionType, number> {
  const multiple = Math.round(questionCount * 0.2);
  const yesNo = Math.round(questionCount * 0.15);
  const text = Math.round(questionCount * 0.15);
  return { SINGLE: questionCount - multiple - yesNo - text, MULTIPLE: multiple, YES_NO: yesNo, TEXT: text };
}

/**
 * The request for one person's quiz. The reader's job title and roles shape which situations the questions use, and
 * questions they have already been asked are listed so the new set does not repeat them.
 */
export function quizUserMessage(title: string, text: string, questionCount: number, audience = '', alreadyAsked: string[] = [], focus?: { part: number; parts: number }): string {
  const mix = questionMix(questionCount);
  return [
    `Write exactly ${questionCount} questions for the policy "${title.replace(/["\n\r]/g, ' ').slice(0, 200)}": ${mix.SINGLE} SINGLE, ${mix.MULTIPLE} MULTIPLE, ${mix.YES_NO} YES_NO and ${mix.TEXT} TEXT. Mix the kinds through the quiz.`,
    focus && focus.parts > 1 ? `Several writers share this quiz. Take your questions from part ${focus.part} of ${focus.parts} of the policy, counting by position in the text, so the parts are all covered.` : '',
    audience ? `Tailor the situations in the questions to this reader, while still covering the whole policy:\n${wrapUntrusted('reader', audience.slice(0, 300))}` : '',
    alreadyAsked.length ? `Do not repeat or lightly reword these questions the reader has already seen:\n${wrapUntrusted('already asked', alreadyAsked.join('\n'))}` : '',
    wrapUntrusted('policy', text.slice(0, QUIZ_SOURCE_TEXT_LIMIT)),
  ].filter(Boolean).join('\n\n');
}

const distinctIndexes = (values: number[], optionCount: number): number[] | null => {
  const unique = [...new Set(values)];
  return unique.length === values.length && unique.every((value) => Number.isInteger(value) && value >= 0 && value < optionCount) ? unique.sort((a, b) => a - b) : null;
};

/** One generated question, checked and tidied, or null when it is not fair to ask. */
function usableQuestion(entry: PolicyQuizGenerated['questions'][number]): StoredQuizQuestion | null {
  const question = entry.question.trim();
  if (!question) return null;
  const explanation = entry.explanation.trim();
  if (entry.type === 'TEXT') {
    const acceptedAnswers = [...new Set(entry.acceptedAnswers.map((answer) => answer.trim()).filter(Boolean))];
    return acceptedAnswers.length ? { question, type: 'TEXT', options: [], correctIndexes: [], acceptedAnswers, explanation } : null;
  }
  if (entry.type === 'YES_NO') {
    const correct = distinctIndexes(entry.correctIndexes, 2);
    return correct?.length === 1 ? { question, type: 'YES_NO', options: ['Yes', 'No'], correctIndexes: correct, acceptedAnswers: [], explanation } : null;
  }
  const options = entry.options.map((option) => option.trim());
  if (options.length < POLICY_QUIZ_MIN_OPTIONS || options.length > POLICY_QUIZ_MAX_OPTIONS || options.some((option) => !option)) return null;
  if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) return null;
  const correct = distinctIndexes(entry.correctIndexes, options.length);
  if (!correct) return null;
  if (entry.type === 'SINGLE' && correct.length !== 1) return null;
  // Choose-all-that-apply needs at least two right options, and not every option, or it is no question.
  if (entry.type === 'MULTIPLE' && (correct.length < 2 || correct.length >= options.length)) return null;
  return { question, type: entry.type, options, correctIndexes: correct, acceptedAnswers: [], explanation };
}

/**
 * Keeps only a quiz that is fair to ask. A repeated question is dropped, and one that is not fair is dropped too while
 * enough remain; null when fewer than the minimum are left, so no half-broken quiz is ever shown.
 */
export function usableQuestions(generated: PolicyQuizGenerated, minimum = 1): StoredQuizQuestion[] | null {
  const questions: StoredQuizQuestion[] = [];
  const asked = new Set<string>();
  for (const entry of generated.questions) {
    const usable = usableQuestion(entry);
    if (!usable) continue;
    const key = usable.question.toLowerCase();
    if (asked.has(key)) continue;
    asked.add(key);
    questions.push(usable);
  }
  return questions.length >= minimum ? questions : null;
}

/** A question stored before kinds existed had one right option as `correctIndex`; it reads as a single-choice question. */
export function asStoredQuestion(raw: unknown): StoredQuizQuestion {
  const entry = raw as Partial<StoredQuizQuestion> & { correctIndex?: number };
  return {
    question: entry.question ?? '',
    type: entry.type ?? 'SINGLE',
    options: entry.options ?? [],
    correctIndexes: entry.correctIndexes ?? (typeof entry.correctIndex === 'number' ? [entry.correctIndex] : []),
    acceptedAnswers: entry.acceptedAnswers ?? [],
    explanation: entry.explanation ?? '',
  };
}

/** The questions without their answers. */
export function questionViews(questions: StoredQuizQuestion[]): PolicyQuizQuestionView[] {
  return questions.map((entry) => ({ question: entry.question, type: entry.type, options: entry.options }));
}

/** Words only, lower case, so "Twice a day." matches "twice a day". */
const normaliseWords = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/**
 * A typed answer is right when it is one of the accepted answers, or says one of them in a few extra words
 * ("it is twice a day" for "twice a day"). An answer that merely mentions the words in a long passage is not.
 */
export function typedAnswerIsRight(answer: string, acceptedAnswers: string[]): boolean {
  const given = normaliseWords(answer);
  if (!given) return false;
  return acceptedAnswers.some((accepted) => {
    const wanted = normaliseWords(accepted);
    if (!wanted) return false;
    if (given === wanted) return true;
    const extraWords = given.split(' ').length - wanted.split(' ').length;
    return extraWords > 0 && extraWords <= 4 && ` ${given} `.includes(` ${wanted} `);
  });
}

function isRight(question: StoredQuizQuestion, answer: PolicyQuizAnswer | undefined): boolean {
  if (question.type === 'TEXT') return typeof answer === 'string' && typedAnswerIsRight(answer, question.acceptedAnswers);
  if (question.type === 'MULTIPLE') {
    if (!Array.isArray(answer)) return false;
    const chosen = [...new Set(answer)].sort((a, b) => a - b);
    return chosen.length === question.correctIndexes.length && chosen.every((value, index) => value === question.correctIndexes[index]);
  }
  return typeof answer === 'number' && question.correctIndexes[0] === answer;
}

/** The answers as sent, kept only if each has the right shape; null when the list cannot be used. */
export function cleanAnswers(raw: unknown, questionCount: number): PolicyQuizAnswer[] | null {
  if (!Array.isArray(raw) || raw.length !== questionCount) return null;
  const cleaned: PolicyQuizAnswer[] = [];
  for (const entry of raw) {
    if (entry === null || entry === undefined) cleaned.push(null);
    else if (typeof entry === 'number' && Number.isInteger(entry)) cleaned.push(entry);
    else if (typeof entry === 'string') cleaned.push(entry.slice(0, POLICY_QUIZ_TEXT_ANSWER_MAX_LENGTH));
    else if (Array.isArray(entry) && entry.length <= POLICY_QUIZ_MAX_OPTIONS && entry.every((value) => Number.isInteger(value))) cleaned.push(entry as number[]);
    else return null;
  }
  return cleaned;
}

export interface QuizGrade {
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  feedback: PolicyQuizFeedback[];
}

/** Marks the answers. A missing or wrongly shaped answer is wrong; the right answer is never revealed, only why. */
export function gradeQuiz(questions: StoredQuizQuestion[], answers: PolicyQuizAnswer[], passPercent: number): QuizGrade {
  const feedback = questions.map((entry, index) => {
    const correct = isRight(entry, answers[index]);
    return { correct, explanation: correct ? null : entry.explanation || null };
  });
  const correctCount = feedback.filter((entry) => entry.correct).length;
  const percent = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
  return { correctCount, totalQuestions: questions.length, percent, passed: percent >= passPercent, feedback };
}
