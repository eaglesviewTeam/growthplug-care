import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { PolicyQuizAnswer, PolicyQuizHistoryEntry, PolicyQuizReport, RequestUser } from '@growthplug-care/shared-types';
import { QUIZ_HISTORY_LIMIT } from './constants/policy-quiz.constants';
import { asStoredQuestion, gradeQuiz } from './helpers/policy-quiz.helper';
import { missedQuestions } from './helpers/policy-quiz-report.helper';

/** A person's own quiz history: each try, what it scored, how long it took, what was missed and what to read again. */
@Injectable()
export class DocumentQuizHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async mine(user: RequestUser): Promise<PolicyQuizHistoryEntry[]> {
    const attempts = await this.prisma.documentQuizAttempt.findMany({
      where: { organisationId: user.organisationId, userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: QUIZ_HISTORY_LIMIT,
      include: {
        quiz: { select: { questions: true } },
        acknowledgement: { select: { version: { select: { versionLabel: true, document: { select: { id: true, title: true } } } } } },
      },
    });
    return attempts.map((attempt) => {
      const questions = (attempt.quiz.questions as unknown[]).map(asStoredQuestion);
      const answers = attempt.answers as unknown as PolicyQuizAnswer[];
      const grade = gradeQuiz(questions, answers, attempt.passPercent);
      return {
        id: attempt.id,
        documentId: attempt.acknowledgement.version.document.id,
        documentTitle: attempt.acknowledgement.version.document.title,
        versionLabel: attempt.acknowledgement.version.versionLabel,
        attemptNumber: attempt.attemptNumber,
        takenAt: attempt.createdAt.toISOString(),
        correctCount: attempt.correctCount,
        totalQuestions: attempt.totalQuestions,
        percent: attempt.percent,
        passed: attempt.passed,
        passPercent: attempt.passPercent,
        durationSeconds: attempt.durationSeconds,
        misses: missedQuestions(questions, answers, grade),
        report: (attempt.report as unknown as PolicyQuizReport | null) ?? null,
      };
    });
  }
}
