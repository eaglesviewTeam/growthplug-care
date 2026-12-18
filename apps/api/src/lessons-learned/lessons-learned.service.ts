import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type LessonLearned } from '@growthplug-care/db';
import { actionSourceGroup, type CorrectiveActionSource, type LessonLearnedView, type LessonThemesResult, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AiCompletionService } from '../ai/ai-completion.service';
import { AI_REVIEW_NOTICE } from '../ai/constants/ai.constants';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { wrapUntrusted } from '../assistant/helpers/prompt.helper';
import { ReferenceService } from '../reference/reference.service';
import { LESSON_ENTITY, LESSON_REFERENCE_PREFIX } from './constants/lesson-learned.constants';
import { LESSON_THEMES_EXCERPT_LENGTH, LESSON_THEMES_MAXIMUM_LESSONS, LESSON_THEMES_MINIMUM_LESSONS, LESSON_THEMES_SYSTEM_PROMPT } from './constants/lesson-themes.constants';
import { LessonThemesSchema } from './schemas/lesson-themes.schema';
import { CreateLessonDto, ListLessonsDto, UpdateLessonDto } from './dto/lesson-learned.dto';

const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null);

/**
 * What a home learned from an inspection, audit or piece of feedback, usually written when an action is raised.
 * Uses the corrective action permissions. A lesson shared with all homes can be read in every home.
 */
@Injectable()
export class LessonsLearnedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly ai: AiCompletionService,
  ) {}

  async list(user: RequestUser, query: ListLessonsDto): Promise<Paginated<LessonLearnedView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      deletedAt: null,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.correctiveActionId ? { correctiveActionId: query.correctiveActionId } : {}),
      ...(query.sourceGroup ? { sourceGroup: query.sourceGroup } : {}),
      ...(query.lessonStatus ? { status: query.lessonStatus } : {}),
      ...dateRangeFilter(query, 'createdAt'),
      AND: [this.visibleTo(user), searchFilter(query.search, ['reference', 'title', 'whatWeLearned'])],
    };
    const [rows, total] = await Promise.all([
      this.prisma.lessonLearned.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.lessonLearned.count({ where }),
    ]);
    const names = await this.namesFor(rows);
    return Pagination.of(rows.map((row) => this.view(row, names)), total, query) as unknown as Paginated<LessonLearnedView>;
  }

  /** Reads the newest lessons this person can see and names the themes and trends in them. Nothing is saved. */
  async themes(user: RequestUser): Promise<LessonThemesResult> {
    if (!this.ai.enabled) throw new BadRequestException('AI is not switched on. Ask your administrator to add the Gemini key.');
    const rows = await this.prisma.lessonLearned.findMany({
      where: { ...scopeToOrganisation(user.organisationId), deletedAt: null, AND: [this.visibleTo(user)] },
      orderBy: { createdAt: 'desc' },
      take: LESSON_THEMES_MAXIMUM_LESSONS,
    });
    if (rows.length < LESSON_THEMES_MINIMUM_LESSONS) throw new BadRequestException(`Write at least ${LESSON_THEMES_MINIMUM_LESSONS} lessons before looking for themes.`);
    const homes = (await this.namesFor(rows)).homes;
    const cut = (value: string | null) => (value ?? '').slice(0, LESSON_THEMES_EXCERPT_LENGTH);
    const prompt = [
      'Find the themes and trends in these lessons learned.',
      ...rows.map((row) => wrapUntrusted(row.reference, `${row.createdAt.toISOString().slice(0, 10)} · ${(row.careHomeId && homes.get(row.careHomeId)) || 'All homes'} · ${row.sourceGroup}\n${row.title}\nHappened: ${cut(row.whatHappened)}\nLearned: ${cut(row.whatWeLearned)}\nChange: ${cut(row.whatWeWillChange)}`)),
    ].join('\n\n');
    const result = await this.ai.object({ label: 'lesson-themes', model: 'default', schema: LessonThemesSchema, instructions: LESSON_THEMES_SYSTEM_PROMPT, prompt, maxOutputTokens: 3000 });
    if (!result) throw new BadRequestException('The themes could not be found just now. Please try again in a few minutes.');
    // Only references that really belong to the lessons read are kept.
    const known = new Set(rows.map((row) => row.reference));
    const themes = result.value.themes
      .map((theme) => ({ ...theme, lessonReferences: theme.lessonReferences.filter((reference) => known.has(reference)) }))
      .filter((theme) => theme.lessonReferences.length >= 2);
    await this.auditLog.record(user, { action: 'lesson.themes.requested', entityType: LESSON_ENTITY, entityId: user.id });
    return { lessonsRead: rows.length, themes, trends: result.value.trends, provider: result.provider, notice: AI_REVIEW_NOTICE };
  }

  async get(user: RequestUser, id: string): Promise<LessonLearnedView> {
    const row = await this.requireRow(user, id);
    return this.view(row, await this.namesFor([row]));
  }

  async create(user: RequestUser, dto: CreateLessonDto): Promise<LessonLearnedView> {
    const source = dto.correctiveActionId ? await this.fromAction(user, dto.correctiveActionId) : null;
    const careHomeId = source?.careHomeId ?? dto.careHomeId ?? null;
    this.access.assertHome(user, 'correctiveAction:create', careHomeId);
    const row = await this.prisma.lessonLearned.create({
      data: {
        organisationId: user.organisationId, careHomeId, reference: await this.references.next(user.organisationId, LESSON_REFERENCE_PREFIX),
        title: dto.title.trim(), whatHappened: dto.whatHappened.trim(), whatWeLearned: dto.whatWeLearned.trim(), whatWeWillChange: text(dto.whatWeWillChange) ?? null,
        sourceGroup: source?.sourceGroup ?? dto.sourceGroup ?? 'OTHER', correctiveActionId: source?.id ?? null, sourceReference: source?.reference ?? null, sourceTitle: source?.title ?? null,
        shareScope: careHomeId ? dto.shareScope ?? 'HOME' : 'ALL_HOMES', ownerId: user.id, createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'lesson.created', entityType: LESSON_ENTITY, entityId: row.id, careHomeId: careHomeId ?? undefined });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateLessonDto): Promise<LessonLearnedView> {
    const row = await this.requireEditable(user, id);
    await this.prisma.lessonLearned.update({
      where: { id },
      data: {
        title: dto.title?.trim(), whatHappened: dto.whatHappened?.trim(), whatWeLearned: dto.whatWeLearned?.trim(), whatWeWillChange: text(dto.whatWeWillChange),
        sourceGroup: row.correctiveActionId ? undefined : dto.sourceGroup, shareScope: row.careHomeId ? dto.shareScope : undefined, updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'lesson.updated', entityType: LESSON_ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined });
    return this.get(user, id);
  }

  /** Sharing publishes the lesson to its home, or to every home when it is shared that widely. */
  async share(user: RequestUser, id: string): Promise<LessonLearnedView> {
    const row = await this.requireEditable(user, id);
    if (row.status === 'SHARED') throw new ConflictException('This lesson is already shared.');
    await this.prisma.lessonLearned.update({ where: { id }, data: { status: 'SHARED', sharedAt: new Date(), updatedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'lesson.shared', entityType: LESSON_ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined });
    return this.get(user, id);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.requireEditable(user, id);
    await this.prisma.lessonLearned.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'lesson.removed', entityType: LESSON_ENTITY, entityId: id, careHomeId: row.careHomeId ?? undefined });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Lessons in the user's homes, plus every lesson shared with all homes. */
  private visibleTo(user: RequestUser) {
    const homes = this.access.homeFilter(user, 'correctiveAction:view', 'careHomeId');
    if (!Object.keys(homes).length) return {};
    return { OR: [homes, { shareScope: 'ALL_HOMES', status: 'SHARED' }, ...(user.access.organisation.includes('correctiveAction:view') ? [{ careHomeId: null }] : [])] };
  }

  private async requireRow(user: RequestUser, id: string): Promise<LessonLearned> {
    const row = await this.prisma.lessonLearned.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), deletedAt: null, AND: [this.visibleTo(user)] } });
    if (!row) throw new NotFoundException('Lesson not found.');
    return row;
  }

  /** The author, or anyone who can edit actions in the home, may change a lesson. */
  private async requireEditable(user: RequestUser, id: string): Promise<LessonLearned> {
    const row = await this.requireRow(user, id);
    if (row.ownerId === user.id) return row;
    try {
      this.access.assertHome(user, 'correctiveAction:edit', row.careHomeId);
    } catch {
      throw new ForbiddenException('Only the author or a manager can change this lesson.');
    }
    return row;
  }

  private async fromAction(user: RequestUser, actionId: string) {
    const action = await this.prisma.correctiveAction.findFirst({
      where: { ...scopeToOrganisation(user.organisationId, { id: actionId }), deletedAt: null, ...this.access.homeFilter(user, 'correctiveAction:view', 'careHomeId') },
      select: { id: true, careHomeId: true, reference: true, title: true, sourceType: true },
    });
    if (!action) throw new NotFoundException('Action not found.');
    return { ...action, sourceGroup: actionSourceGroup(action.sourceType as CorrectiveActionSource) };
  }

  private async namesFor(rows: LessonLearned[]) {
    const [people, homes] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.ownerId))] } }, select: { id: true, displayName: true } }),
      this.prisma.careHome.findMany({ where: { id: { in: [...new Set(rows.flatMap((row) => (row.careHomeId ? [row.careHomeId] : [])))] } }, select: { id: true, name: true } }),
    ]);
    return { people: new Map(people.map((person) => [person.id, person.displayName])), homes: new Map(homes.map((home) => [home.id, home.name])) };
  }

  private view(row: LessonLearned, names: { people: Map<string, string>; homes: Map<string, string> }): LessonLearnedView {
    return {
      id: row.id, reference: row.reference, careHomeId: row.careHomeId, careHomeName: row.careHomeId ? names.homes.get(row.careHomeId) ?? null : null, title: row.title,
      whatHappened: row.whatHappened, whatWeLearned: row.whatWeLearned, whatWeWillChange: row.whatWeWillChange, sourceGroup: row.sourceGroup as LessonLearnedView['sourceGroup'],
      correctiveActionId: row.correctiveActionId, sourceReference: row.sourceReference, sourceTitle: row.sourceTitle, shareScope: row.shareScope as LessonLearnedView['shareScope'],
      status: row.status as LessonLearnedView['status'], ownerId: row.ownerId, ownerName: names.people.get(row.ownerId) ?? 'Unknown', sharedAt: row.sharedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
