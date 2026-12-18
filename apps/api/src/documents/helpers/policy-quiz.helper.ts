import { POLICY_QUIZ_OPTION_COUNT, type PolicyQuizFeedback, type PolicyQuizQuestionView } from '@growthplug-care/shared-types';
import { wrapUntrusted } from '../../assistant/helpers/prompt.helper';
import { QUIZ_SOURCE_TEXT_LIMIT } from '../constants/policy-quiz.constants';
import type { StoredQuizQuestion } from '../interfaces/policy-quiz.interface';
import type { PolicyQuizGenerated } from '../schemas/policy-quiz.schema';

export function quizUserMessage(title: string, text: string, questionCount: number): string {
  return `Write exactly ${questionCount} questions for the policy "${title.replace(/["\n\r]/g, ' ').slice(0, 200)}".\n\n${wrapUntrusted('policy', text.slice(0, QUIZ_SOURCE_TEXT_LIMIT))}`;
}

/**
 * Keeps only a quiz that is fair to ask: every question has its full set of different options, and the right one is a real option.
 * Returns null when the model's quiz is not usable, so no half-broken quiz is ever shown.
 */
export function usableQuestions(generated: PolicyQuizGenerated, minimum = 1): StoredQuizQuestion[] | null {
  const questions: StoredQuizQuestion[] = [];
  const asked = new Set<string>();
  for (const entry of generated.questions) {
    const options = entry.options.map((option) => option.trim());
    const distinct = new Set(options.map((option) => option.toLowerCase()));
    if (!entry.question.trim() || options.length !== POLICY_QUIZ_OPTION_COUNT || options.some((option) => !option) || distinct.size !== options.length) return null;
    if (entry.correctIndex < 0 || entry.correctIndex >= options.length) return null;
    // With this many questions a repeat is dropped rather than spoiling the whole quiz.
    const key = entry.question.trim().toLowerCase();
    if (asked.has(key)) continue;
    asked.add(key);
    questions.push({ question: entry.question.trim(), options, correctIndex: entry.correctIndex, explanation: entry.explanation.trim() });
  }
  return questions.length >= minimum ? questions : null;
}

/** The questions without their answers. */
export function questionViews(questions: StoredQuizQuestion[]): PolicyQuizQuestionView[] {
  return questions.map((entry) => ({ question: entry.question, options: entry.options }));
}

export interface QuizGrade {
  correctCount: number;
  totalQuestions: number;
  percent: number;
  passed: boolean;
  feedback: PolicyQuizFeedback[];
}

/** Marks the answers. A missing or out-of-range answer is wrong; the right answer is never revealed, only why. */
export function gradeQuiz(questions: StoredQuizQuestion[], answers: number[], passPercent: number): QuizGrade {
  const feedback = questions.map((entry, index) => {
    const correct = answers[index] === entry.correctIndex;
    return { correct, explanation: correct ? null : entry.explanation || null };
  });
  const correctCount = feedback.filter((entry) => entry.correct).length;
  const percent = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
  return { correctCount, totalQuestions: questions.length, percent, passed: percent >= passPercent, feedback };
}
