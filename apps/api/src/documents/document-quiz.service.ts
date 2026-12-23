import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { POLICY_QUIZ_MIN_QUESTIONS, policyQuizQuestionCount, type PolicyQuizAnswer, type PolicyQuizReport, type PolicyQuizResult, type PolicyQuizReview, type PolicyQuizView, type RequestUser } from '@growthplug-care/shared-types';
import { AiCompletionService } from '../ai/ai-completion.service';
import { AuditService } from '../audit/audit.service';
import { QUIZ_BATCH_SIZE, QUIZ_EXTRA_QUESTIONS, QUIZ_MAX_OUTPUT_TOKENS, QUIZ_MINIMUM_TEXT_LENGTH, QUIZ_REPORT_MAX_OUTPUT_TOKENS, QUIZ_REPORT_SYSTEM_PROMPT, QUIZ_SOURCE_TEXT_LIMIT } from './constants/policy-quiz.constants';
import type { SubmitPolicyQuizDto } from './dto/policy-quiz.dto';
import { canOpenAsRecipient } from './helpers/document-access.helper';
import { asStoredQuestion, cleanAnswers, gradeQuiz, questionViews, quizUserMessage, usableQuestions } from './helpers/policy-quiz.helper';
import { missedQuestions, reportFromAnswers, reportFromModel, reportUserMessage, secondsBetween } from './helpers/policy-quiz-report.helper';
import type { StoredQuizQuestion } from './interfaces/policy-quiz.interface';
import { DocumentsService } from './documents.service';
import { DocumentQuizSettingsService } from './document-quiz-settings.service';
import { policyQuizReportSchema } from './schemas/policy-quiz-report.schema';
import { policyQuizSchema } from './schemas/policy-quiz.schema';

/**
 * The quiz that follows reading a policy. Gemini writes a fresh set of questions for each person, shaped by their job
 * title and roles and avoiding questions they have already seen, and keeps it so a manager can see exactly what that
 * person was asked. Passing earns the "policy understood" badge; it never blocks acknowledging.
 */
@Injectable()
export class DocumentQuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiCompletionService,
    private readonly auditLog: AuditService,
    private readonly documents: DocumentsService,
    private readonly settings: DocumentQuizSettingsService,
  ) {}

  /** The person's screen reached the end of the text. The quiz opens only after this. */
  async finishedReading(user: RequestUser, id: string): Promise<{ readToEnd: boolean }> {
    const row = await this.requireOwn(user, id);
    if (!row.openedAt) throw new BadRequestException('Please open the policy first.');
    if (!row.readToEndAt) await this.prisma.documentAcknowledgement.update({ where: { id }, data: { readToEndAt: new Date() } });
    return { readToEnd: true };
  }

  /** This person's questions: the set they have not answered yet, or a new one written for them now. */
  async quiz(user: RequestUser, id: string): Promise<PolicyQuizView> {
    const row = await this.requireOwn(user, id);
    if (!row.readToEndAt) throw new BadRequestException('Read to the end of the policy first. The quiz opens then.');
    const stored = await this.openQuiz(id) ?? (await this.writeQuiz(row, user));
    if (!stored) throw new BadRequestException(this.ai.enabled && (row.version.extractedText?.trim().length ?? 0) >= QUIZ_MINIMUM_TEXT_LENGTH ? 'The quiz could not be written just now. Please try again in a minute.' : 'A quiz is not available for this policy. You can still confirm that you have read it.');
    const { passPercent } = await this.settings.inUse(user.organisationId);
    return { questions: questionViews(stored.questions), passPercent, provider: stored.provider, elapsedSeconds: secondsBetween(stored.startedAt, new Date()) };
  }

  async submit(user: RequestUser, id: string, dto: SubmitPolicyQuizDto): Promise<PolicyQuizResult> {
    const row = await this.requireOwn(user, id);
    if (!row.readToEndAt) throw new BadRequestException('Read to the end of the policy first. The quiz opens then.');
    const quiz = await this.prisma.documentQuiz.findFirst({ where: { acknowledgementId: id, attempts: { none: {} } }, orderBy: { createdAt: 'desc' } });
    if (!quiz) throw new NotFoundException('There is no quiz waiting for your answers. Open the quiz again.');
    const questions = (quiz.questions as unknown[]).map(asStoredQuestion);
    const answers = cleanAnswers(dto.answers, questions.length);
    if (!answers) throw new BadRequestException('Answer every question before you send.');
    const { passPercent } = await this.settings.inUse(user.organisationId);
    const grade = gradeQuiz(questions, answers, passPercent);
    const finishedAt = new Date();
    const durationSeconds = secondsBetween(quiz.startedAt, finishedAt);
    const report = await this.reportFor(row, grade, missedQuestions(questions, answers, grade));
    const attemptNumber = (await this.prisma.documentQuizAttempt.count({ where: { acknowledgementId: id } })) + 1;
    const badgeEarned = grade.passed && !row.quizPassedAt;
    await this.prisma.$transaction([
      this.prisma.documentQuizAttempt.create({ data: { organisationId: user.organisationId, quizId: quiz.id, acknowledgementId: id, userId: user.id, correctCount: grade.correctCount, totalQuestions: grade.totalQuestions, percent: grade.percent, passed: grade.passed, answers: answers as never, attemptNumber, passPercent, startedAt: quiz.startedAt, durationSeconds, report: report as never } }),
      this.prisma.documentAcknowledgement.update({
        where: { id },
        data: { quizBestPercent: Math.max(row.quizBestPercent ?? 0, grade.percent), ...(badgeEarned ? { quizPassedAt: new Date() } : {}) },
      }),
    ]);
    await this.auditLog.record(user, { action: grade.passed ? 'document.quiz_passed' : 'document.quiz_failed', entityType: 'Document', entityId: row.documentId, careHomeId: row.careHomeId, metadata: { versionId: row.versionId, percent: grade.percent, attemptNumber, durationSeconds } });
    return { correctCount: grade.correctCount, totalQuestions: grade.totalQuestions, percent: grade.percent, passed: grade.passed, passPercent, feedback: grade.feedback, badgeEarned, attemptNumber, durationSeconds, report };
  }

  /** For a manager: every set of questions written for each version, who it was written for, and how they answered. */
  async review(user: RequestUser, documentId: string): Promise<PolicyQuizReview> {
    const document = await this.documents.requireReadable(user, documentId);
    const versionIds = document.versions.map((version) => version.id);
    const quizzes = await this.prisma.documentQuiz.findMany({
      where: { organisationId: user.organisationId, versionId: { in: versionIds } },
      include: { attempts: { orderBy: { createdAt: 'desc' }, take: 1 } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const people = await this.prisma.user.findMany({ where: { id: { in: [...new Set(quizzes.map((quiz) => quiz.userId).filter((value): value is string => !!value))] } }, select: { id: true, displayName: true } });
    const names = new Map(people.map((person) => [person.id, person.displayName]));
    return {
      versions: document.versions
        .map((version) => ({ version, sets: quizzes.filter((entry) => entry.versionId === version.id) }))
        .filter((entry) => entry.sets.length)
        .map(({ version, sets }) => ({
          versionId: version.id,
          versionLabel: version.versionLabel,
          isCurrent: version.id === document.currentVersionId,
          sets: sets.map((quiz) => {
            const attempt = quiz.attempts[0];
            return {
              id: quiz.id,
              userName: quiz.userId ? names.get(quiz.userId) ?? 'Former colleague' : 'Everyone (written before quizzes were personal)',
              audience: quiz.audience,
              provider: quiz.provider,
              createdAt: quiz.createdAt.toISOString(),
              questions: (quiz.questions as unknown[]).map(asStoredQuestion),
              attempt: attempt ? { id: attempt.id, attemptNumber: attempt.attemptNumber, takenAt: attempt.createdAt.toISOString(), correctCount: attempt.correctCount, totalQuestions: attempt.totalQuestions, percent: attempt.percent, passed: attempt.passed, durationSeconds: attempt.durationSeconds, answers: attempt.answers as unknown as PolicyQuizAnswer[], report: (attempt.report as unknown as PolicyQuizReport | null) ?? null } : null,
            };
          }),
        })),
    };
  }

  /** The person's set that has not been answered yet, so reopening the quiz shows the same questions. */
  private async openQuiz(acknowledgementId: string) {
    const found = await this.prisma.documentQuiz.findFirst({ where: { acknowledgementId, attempts: { none: {} } }, orderBy: { createdAt: 'desc' } });
    if (!found) return null;
    // A set written before timing began starts its clock the first time it is shown again.
    const startedAt = found.startedAt ?? (await this.prisma.documentQuiz.update({ where: { id: found.id }, data: { startedAt: new Date() } })).startedAt;
    return { questions: (found.questions as unknown[]).map(asStoredQuestion), provider: found.provider, startedAt };
  }

  /** What the model is told about the reader: their job title and roles. */
  private async audienceOf(user: RequestUser): Promise<string> {
    const person = await this.prisma.user.findUnique({ where: { id: user.id }, select: { jobTitle: true, assignments: { where: { deletedAt: null }, select: { role: { select: { name: true } } } } } });
    const roles = [...new Set((person?.assignments ?? []).map((entry) => entry.role.name))];
    return [person?.jobTitle ? `Job title: ${person.jobTitle}` : '', roles.length ? `Roles: ${roles.join(', ')}` : ''].filter(Boolean).join('. ');
  }

  /** Questions this person has been asked about this policy before, so a new set does not repeat them. */
  private async seenBefore(acknowledgementId: string): Promise<string[]> {
    const earlier = await this.prisma.documentQuiz.findMany({ where: { acknowledgementId }, orderBy: { createdAt: 'desc' }, take: 3, select: { questions: true } });
    return earlier.flatMap((entry) => (entry.questions as unknown[]).map((question) => asStoredQuestion(question).question)).slice(0, 60);
  }

  /** Asks Gemini for this person's questions. With no key, too little text or an unusable answer there is no quiz and nothing is stored. */
  private async writeQuiz(row: { id: string; versionId: string; organisationId: string; version: { extractedText: string | null; document: { title: string } } }, user: RequestUser) {
    const text = row.version.extractedText?.trim() ?? '';
    if (!this.ai.enabled || text.length < QUIZ_MINIMUM_TEXT_LENGTH) return null;
    // The organisation's own number when it has set one; otherwise the longer the policy, the more questions: 20 up to 50.
    const settings = await this.settings.inUse(row.organisationId);
    const questionCount = settings.questionCount ?? policyQuizQuestionCount(Math.min(text.length, QUIZ_SOURCE_TEXT_LIMIT));
    const [audience, seen] = await Promise.all([this.audienceOf(user), this.seenBefore(row.id)]);
    // The quiz is written in parallel batches, each short enough to finish well inside the request time limit.
    const parts = Math.ceil(questionCount / QUIZ_BATCH_SIZE);
    const batchSize = Math.ceil((questionCount + QUIZ_EXTRA_QUESTIONS) / parts);
    const batches = await Promise.all(Array.from({ length: parts }, (_, index) => this.ai.object({
      label: 'policy-quiz',
      schema: policyQuizSchema(batchSize),
      instructions: settings.instructions,
      prompt: quizUserMessage(row.version.document.title, text, batchSize, audience, seen, { part: index + 1, parts }),
      maxOutputTokens: QUIZ_MAX_OUTPUT_TOKENS,
    })));
    const written = batches.filter((batch): batch is NonNullable<typeof batch> => !!batch);
    const usable = written.length ? usableQuestions({ questions: written.flatMap((batch) => batch.value.questions) }, Math.min(questionCount, POLICY_QUIZ_MIN_QUESTIONS)) : null;
    const questions = usable?.slice(0, questionCount) ?? null;
    const answer = written[0];
    if (!answer || !questions) return null;
    // The clock starts now: the questions are written, and the next thing that happens is the person seeing them.
    const startedAt = new Date();
    await this.prisma.documentQuiz.create({ data: { organisationId: row.organisationId, versionId: row.versionId, acknowledgementId: row.id, userId: user.id, audience, questions: questions as never, provider: answer.provider, startedAt } });
    return { questions, provider: answer.provider, startedAt };
  }

  /** The short report after a quiz: AI names the parts of the policy to read again; with no AI it comes from the wrong answers alone. */
  private async reportFor(row: { version: { extractedText: string | null; document: { title: string } } }, grade: ReturnType<typeof gradeQuiz>, misses: ReturnType<typeof missedQuestions>): Promise<PolicyQuizReport> {
    const text = row.version.extractedText?.trim() ?? '';
    if (misses.length && this.ai.enabled && text.length >= QUIZ_MINIMUM_TEXT_LENGTH) {
      const written = await this.ai.object({ label: 'policy-quiz-report', schema: policyQuizReportSchema, instructions: QUIZ_REPORT_SYSTEM_PROMPT, prompt: reportUserMessage(row.version.document.title, text, grade, misses), maxOutputTokens: QUIZ_REPORT_MAX_OUTPUT_TOKENS });
      const report = written ? reportFromModel(written.value) : null;
      if (report) return report;
    }
    return reportFromAnswers(grade, misses);
  }

  private async requireOwn(user: RequestUser, id: string) {
    const row = await this.prisma.documentAcknowledgement.findFirst({ where: { id, organisationId: user.organisationId }, include: { version: { select: { extractedText: true, document: { select: { title: true } } } } } });
    if (!row || !canOpenAsRecipient(row, user.id)) throw new NotFoundException('That document was not found in your list.');
    return row;
  }
}
