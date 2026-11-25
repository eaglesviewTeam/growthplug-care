import Anthropic from '@anthropic-ai/sdk';
import { BadRequestException, HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@growthplug-care/db';
import type { AssistantAnswer, AssistantCapabilities, AssistantHistoryItem, AssistantReference, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { ASSISTANT_CAPABILITY_LIST } from '@growthplug-care/shared-types';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import {
  ASSISTANT_DEFAULT_MODEL,
  ASSISTANT_MAX_RETRIES,
  ASSISTANT_REQUEST_TIMEOUT_MS,
  DAILY_QUESTION_CAP,
  DRAFT_BANNER,
} from './constants/assistant.constants';
import type { AskAssistantDto, ListAssistantHistoryDto } from './dto/assistant.dto';
import { isOverDailyCap, remainingQuestions, startOfUtcDay } from './helpers/daily-cap.helper';
import { isDraftReportRequest } from './helpers/draft-request.helper';
import { ASSISTANT_SYSTEM_PROMPT } from './helpers/prompt.helper';
import { selectCitedReferences } from './helpers/reference.helper';
import type { AssistantProvider } from './interfaces/assistant.interfaces';
import { AnthropicAssistantProvider } from './providers/anthropic-assistant.provider';
import { LocalAssistantProvider } from './providers/local-assistant.provider';
import { AssistantToolsService } from './tools/assistant-tools.service';

/** Takes a question, lets a provider answer it from permission-filtered records, and keeps a log. */
@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly local = new LocalAssistantProvider();
  private readonly anthropic: AssistantProvider | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tools: AssistantToolsService,
    config: ConfigService,
  ) {
    const apiKey = config.get<string>('ANTHROPIC_API_KEY');
    const model = config.get<string>('ANTHROPIC_MODEL') || ASSISTANT_DEFAULT_MODEL;
    this.anthropic = apiKey ? new AnthropicAssistantProvider(new Anthropic({ apiKey, timeout: ASSISTANT_REQUEST_TIMEOUT_MS, maxRetries: ASSISTANT_MAX_RETRIES }), model) : null;
  }

  async capabilities(user: RequestUser): Promise<AssistantCapabilities> {
    const askedToday = await this.askedToday(user);
    return { capabilities: ASSISTANT_CAPABILITY_LIST, provider: (this.anthropic ?? this.local).name, dailyLimit: DAILY_QUESTION_CAP, remainingToday: remainingQuestions(askedToday, DAILY_QUESTION_CAP) };
  }

  async ask(user: RequestUser, dto: AskAssistantDto): Promise<AssistantAnswer> {
    const askedToday = await this.askedToday(user);
    if (isOverDailyCap(askedToday, DAILY_QUESTION_CAP)) {
      throw new HttpException(`You have reached today's limit of ${DAILY_QUESTION_CAP} questions. It resets at midnight UTC.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } }))) {
      throw new BadRequestException('That care home does not exist.');
    }

    const question = dto.question.trim();
    const runner = this.tools.forContext({ user, careHomeId: dto.careHomeId, today: new Date() });
    const input = { question, systemPrompt: ASSISTANT_SYSTEM_PROMPT, tools: runner };
    let provider: AssistantProvider = this.anthropic ?? this.local;
    let answerText: string;
    try {
      answerText = (await provider.answer(input)).answer;
    } catch (error) {
      if (provider === this.local) throw error;
      // Never show the person provider details; fall back to the rule-based answer instead.
      this.logger.warn(`AI provider failed (${error instanceof Error ? error.constructor.name : 'unknown'}); answering with the local provider.`);
      provider = this.local;
      answerText = (await provider.answer(input)).answer;
    }

    const draft = isDraftReportRequest(question);
    const answer = draft ? `${DRAFT_BANNER}\n\n${answerText.replace(/^\s*DRAFT\b[:.]?\s*\n/i, '')}` : answerText;
    const references: AssistantReference[] = selectCitedReferences(answer, runner.collectedReferences());
    await this.prisma.assistantInteraction.create({
      data: { organisationId: user.organisationId as string, userId: user.id, question, answer, references: references as never, provider: provider.label },
    });
    return { answer, references, provider: provider.name, draft, remainingToday: remainingQuestions(askedToday + 1, DAILY_QUESTION_CAP) };
  }

  /** The person's own past questions only. */
  async history(user: RequestUser, query: ListAssistantHistoryDto): Promise<Paginated<AssistantHistoryItem>> {
    const where = { organisationId: user.organisationId as string, userId: user.id };
    const [rows, total] = await Promise.all([
      this.prisma.assistantInteraction.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.assistantInteraction.count({ where }),
    ]);
    const data: AssistantHistoryItem[] = rows.map((row) => ({ id: row.id, question: row.question, answer: row.answer, references: row.references as unknown as AssistantReference[], provider: row.provider, createdAt: row.createdAt.toISOString() }));
    return Pagination.of(data, total, query) as unknown as Paginated<AssistantHistoryItem>;
  }

  private askedToday(user: RequestUser): Promise<number> {
    return this.prisma.assistantInteraction.count({ where: { organisationId: user.organisationId as string, userId: user.id, createdAt: { gte: startOfUtcDay() } } });
  }
}
