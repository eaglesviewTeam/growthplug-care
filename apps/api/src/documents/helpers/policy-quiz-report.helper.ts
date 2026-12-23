import { POLICY_QUIZ_OPTION_LETTERS, type PolicyQuizAnswer, type PolicyQuizHistoryMiss, type PolicyQuizReport } from '@growthplug-care/shared-types';
import { wrapUntrusted } from '../../assistant/helpers/prompt.helper';
import { QUIZ_REPORT_MAX_SECTIONS, QUIZ_SOURCE_TEXT_LIMIT } from '../constants/policy-quiz.constants';
import type { StoredQuizQuestion } from '../interfaces/policy-quiz.interface';
import type { PolicyQuizReportGenerated } from '../schemas/policy-quiz-report.schema';
import type { QuizGrade } from './policy-quiz.helper';

/** Whole seconds between two moments; never negative, and capped at a day so a quiz left open overnight stays readable. */
export function secondsBetween(startedAt: Date | null, endedAt: Date): number {
  if (!startedAt) return 0;
  return Math.min(24 * 60 * 60, Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)));
}

/** What the person answered, in words a manager or the person can read back. */
export function describeAnswer(question: StoredQuizQuestion, answer: PolicyQuizAnswer | undefined): string {
  if (question.type === 'TEXT') return typeof answer === 'string' && answer.trim() ? answer.trim() : 'No answer';
  const chosen = Array.isArray(answer) ? answer : typeof answer === 'number' ? [answer] : [];
  const words = chosen
    .filter((index) => index >= 0 && index < question.options.length)
    .map((index) => (question.type === 'YES_NO' ? question.options[index] : `${POLICY_QUIZ_OPTION_LETTERS[index]}. ${question.options[index]}`));
  return words.length ? words.join('; ') : 'No answer';
}

/** The questions a person got wrong, with what they answered and why the right answer is right. */
export function missedQuestions(questions: StoredQuizQuestion[], answers: PolicyQuizAnswer[], grade: Pick<QuizGrade, 'feedback'>): PolicyQuizHistoryMiss[] {
  return questions.flatMap((question, index) => (grade.feedback[index]?.correct
    ? []
    : [{ question: question.question, yourAnswer: describeAnswer(question, answers[index]), explanation: grade.feedback[index]?.explanation ?? null }]));
}

/** The report when AI is not available: built from the wrong answers alone. */
export function reportFromAnswers(grade: Pick<QuizGrade, 'percent' | 'passed' | 'correctCount' | 'totalQuestions'>, misses: PolicyQuizHistoryMiss[]): PolicyQuizReport {
  if (!misses.length) return { summary: `You answered every question right (${grade.correctCount} of ${grade.totalQuestions}). Well done.`, sections: [], source: 'answers' };
  const summary = grade.passed
    ? `You passed with ${grade.percent}%. A few points are worth a second look.`
    : `You got ${grade.correctCount} of ${grade.totalQuestions} right (${grade.percent}%). Read the points below again in the policy, then try the quiz again.`;
  return {
    summary,
    sections: misses.slice(0, QUIZ_REPORT_MAX_SECTIONS).map((miss) => ({ topic: miss.question, reason: miss.explanation ?? 'Check this point in the policy.' })),
    source: 'answers',
  };
}

/** A model-written report, tidied: empty parts dropped and the list cut to its limit. Null when nothing usable is left. */
export function reportFromModel(generated: PolicyQuizReportGenerated): PolicyQuizReport | null {
  const summary = generated.summary.trim();
  if (!summary) return null;
  const sections = generated.sections
    .map((section) => ({ topic: section.topic.trim(), reason: section.reason.trim() }))
    .filter((section) => section.topic && section.reason)
    .slice(0, QUIZ_REPORT_MAX_SECTIONS);
  return { summary, sections, source: 'ai' };
}

/** The request for the report: how the person did, the questions they got wrong and the policy they were asked about. */
export function reportUserMessage(title: string, text: string, grade: Pick<QuizGrade, 'percent' | 'correctCount' | 'totalQuestions'>, misses: PolicyQuizHistoryMiss[]): string {
  const wrong = misses.map((miss, index) => `${index + 1}. ${miss.question}${miss.explanation ? ` (the policy says: ${miss.explanation})` : ''}`).join('\n');
  return [
    `Policy: "${title.replace(/["\n\r]/g, ' ').slice(0, 200)}". The person got ${grade.correctCount} of ${grade.totalQuestions} right (${grade.percent}%).`,
    wrapUntrusted('questions got wrong', wrong),
    wrapUntrusted('policy', text.slice(0, QUIZ_SOURCE_TEXT_LIMIT)),
  ].join('\n\n');
}
