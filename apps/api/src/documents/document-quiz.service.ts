import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { POLICY_QUIZ_MIN_QUESTIONS, POLICY_QUIZ_PASS_PERCENT, policyQuizQuestionCount, type PolicyQuizResult, type PolicyQuizReview, type PolicyQuizView, type RequestUser } from '@growthplug-care/shared-types';
import { AiCompletionService } from '../ai/ai-completion.service';
import { AuditService } from '../audit/audit.service';
import { QUIZ_MAX_OUTPUT_TOKENS, QUIZ_MINIMUM_TEXT_LENGTH, QUIZ_SOURCE_TEXT_LIMIT, QUIZ_SYSTEM_PROMPT } from './constants/policy-quiz.constants';
import type { SubmitPolicyQuizDto } from './dto/policy-quiz.dto';
import { canOpenAsRecipient } from './helpers/document-access.helper';
import { gradeQuiz, questionViews, quizUserMessage, usableQuestions } from './helpers/policy-quiz.helper';
import type { StoredQuizQuestion } from './interfaces/policy-quiz.interface';
import { DocumentsService } from './documents.service';
import { policyQuizSchema } from './schemas/policy-quiz.schema';

/**
 * The quiz that follows reading a policy. Gemini writes the questions once for each version of a policy and they are
 * kept, so everyone is asked the same ones. Passing earns the "policy understood" badge; it never blocks acknowledging.
 */
@Injectable()
export class DocumentQuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiCompletionService,
    private readonly auditLog: AuditService,
    private readonly documents: DocumentsService,
  ) {}

  /** The person's screen reached the end of the text. The quiz opens only after this. */
  async finishedReading(user: RequestUser, id: string): Promise<{ readToEnd: boolean }> {
    const row = await this.requireOwn(user, id);
    if (!row.openedAt) throw new BadRequestException('Please open the policy first.');
    if (!row.readToEndAt) await this.prisma.documentAcknowledgement.update({ where: { id }, data: { readToEndAt: new Date() } });
    return { readToEnd: true };
  }

  /** The questions, written now if this version has none yet. */
  async quiz(user: RequestUser, id: string): Promise<PolicyQuizView> {
    const row = await this.requireOwn(user, id);
    if (!row.readToEndAt) throw new BadRequestException('Read to the end of the policy first. The quiz opens then.');
    const stored = await this.storedQuiz(row.versionId) ?? (await this.writeQuiz(row));
    if (!stored) throw new BadRequestException('A quiz is not available for this policy. You can still confirm that you have read it.');
    return { questions: questionViews(stored.questions), passPercent: POLICY_QUIZ_PASS_PERCENT, provider: stored.provider };
  }

  async submit(user: RequestUser, id: string, dto: SubmitPolicyQuizDto): Promise<PolicyQuizResult> {
    const row = await this.requireOwn(user, id);
    if (!row.readToEndAt) throw new BadRequestException('Read to the end of the policy first. The quiz opens then.');
    const quiz = await this.prisma.documentQuiz.findUnique({ where: { versionId: row.versionId } });
    if (!quiz) throw new NotFoundException('There is no quiz for this policy yet.');
    const questions = quiz.questions as unknown as StoredQuizQuestion[];
    if (dto.answers.length !== questions.length) throw new BadRequestException('Answer every question before you send.');
    const grade = gradeQuiz(questions, dto.answers, POLICY_QUIZ_PASS_PERCENT);
    const badgeEarned = grade.passed && !row.quizPassedAt;
    await this.prisma.$transaction([
      this.prisma.documentQuizAttempt.create({ data: { organisationId: user.organisationId, quizId: quiz.id, acknowledgementId: id, userId: user.id, correctCount: grade.correctCount, totalQuestions: grade.totalQuestions, percent: grade.percent, passed: grade.passed, answers: dto.answers } }),
      this.prisma.documentAcknowledgement.update({
        where: { id },
        data: { quizBestPercent: Math.max(row.quizBestPercent ?? 0, grade.percent), ...(badgeEarned ? { quizPassedAt: new Date() } : {}) },
      }),
    ]);
    await this.auditLog.record(user, { action: grade.passed ? 'document.quiz_passed' : 'document.quiz_failed', entityType: 'Document', entityId: row.documentId, careHomeId: row.careHomeId, metadata: { versionId: row.versionId, percent: grade.percent } });
    return { correctCount: grade.correctCount, totalQuestions: grade.totalQuestions, percent: grade.percent, passed: grade.passed, passPercent: POLICY_QUIZ_PASS_PERCENT, feedback: grade.feedback, badgeEarned };
  }

  /** For a manager: every version's quiz with its answers, and each attempt made on it with what the person chose. */
  async review(user: RequestUser, documentId: string): Promise<PolicyQuizReview> {
    const document = await this.documents.requireReadable(user, documentId);
    const versionIds = document.versions.map((version) => version.id);
    const quizzes = await this.prisma.documentQuiz.findMany({
      where: { organisationId: user.organisationId, versionId: { in: versionIds } },
      include: { attempts: { orderBy: { createdAt: 'desc' }, take: 500 } },
    });
    const people = await this.prisma.user.findMany({ where: { id: { in: [...new Set(quizzes.flatMap((quiz) => quiz.attempts.map((attempt) => attempt.userId)))] } }, select: { id: true, displayName: true } });
    const names = new Map(people.map((person) => [person.id, person.displayName]));
    return {
      versions: document.versions
        .map((version) => ({ version, quiz: quizzes.find((entry) => entry.versionId === version.id) }))
        .filter((entry): entry is { version: typeof entry.version; quiz: NonNullable<typeof entry.quiz> } => !!entry.quiz)
        .map(({ version, quiz }) => ({
          versionId: version.id,
          versionLabel: version.versionLabel,
          isCurrent: version.id === document.currentVersionId,
          provider: quiz.provider,
          createdAt: quiz.createdAt.toISOString(),
          questions: quiz.questions as unknown as StoredQuizQuestion[],
          attempts: quiz.attempts.map((attempt) => ({
            id: attempt.id,
            userName: names.get(attempt.userId) ?? 'Former colleague',
            takenAt: attempt.createdAt.toISOString(),
            correctCount: attempt.correctCount,
            totalQuestions: attempt.totalQuestions,
            percent: attempt.percent,
            passed: attempt.passed,
            answers: attempt.answers as unknown as number[],
          })),
        })),
    };
  }

  private async storedQuiz(versionId: string) {
    const found = await this.prisma.documentQuiz.findUnique({ where: { versionId } });
    return found ? { questions: found.questions as unknown as StoredQuizQuestion[], provider: found.provider } : null;
  }

  /** Asks Gemini for the questions. With no key, too little text or an unusable answer there is no quiz and nothing is stored. */
  private async writeQuiz(row: { versionId: string; organisationId: string; version: { extractedText: string | null; document: { title: string } } }) {
    const text = row.version.extractedText?.trim() ?? '';
    if (!this.ai.enabled || text.length < QUIZ_MINIMUM_TEXT_LENGTH) return null;
    // The longer the policy, the more questions: at least 20, up to 50.
    const questionCount = policyQuizQuestionCount(Math.min(text.length, QUIZ_SOURCE_TEXT_LIMIT));
    const answer = await this.ai.object({ label: 'policy-quiz', schema: policyQuizSchema(questionCount), instructions: QUIZ_SYSTEM_PROMPT, prompt: quizUserMessage(row.version.document.title, text, questionCount), maxOutputTokens: QUIZ_MAX_OUTPUT_TOKENS });
    const questions = answer ? usableQuestions(answer.value, Math.min(questionCount, POLICY_QUIZ_MIN_QUESTIONS)) : null;
    if (!answer || !questions) return null;
    try {
      await this.prisma.documentQuiz.create({ data: { organisationId: row.organisationId, versionId: row.versionId, questions: questions as never, provider: answer.provider } });
      return { questions, provider: answer.provider };
    } catch {
      // Someone else's request wrote the quiz first: use theirs so everyone sees the same questions.
      return this.storedQuiz(row.versionId);
    }
  }

  private async requireOwn(user: RequestUser, id: string) {
    const row = await this.prisma.documentAcknowledgement.findFirst({ where: { id, organisationId: user.organisationId }, include: { version: { select: { extractedText: true, document: { select: { title: true } } } } } });
    if (!row || !canOpenAsRecipient(row, user.id)) throw new NotFoundException('That document was not found in your list.');
    return row;
  }
}
