import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, Prisma } from '@growthplug-care/db';
import { CHOICE_ANSWER_TYPES, CONDITION_ANSWER_TYPES, FIXED_ANSWER_OPTIONS, RATING_SCALE_MAX, SCORED_ANSWER_TYPES, type AuditAnswerType, type AuditTemplateStatus, type AuditTemplateSummary, type AuditTemplateView, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { ListTemplatesDto, SaveTemplateDto, TEMPLATE_STATUS_VALUES, type TemplateQuestionDto } from './dto/audit-template.dto';
import { TEMPLATE_TREE, toSections, toTemplateSummary } from './helpers/audit.mapper';

const COUNTS = { _count: { select: { questions: true, audits: true } } } as const;

/** Builder operations. Only drafts change; a published template is frozen so past audits stay meaningful. */
@Injectable()
export class AuditTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly references: ReferenceService,
  ) {}

  async list(user: RequestUser, query: ListTemplatesDto): Promise<Paginated<AuditTemplateSummary>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...enumFilter(query.status, TEMPLATE_STATUS_VALUES, 'status'),
      ...(query.category ? { category: query.category } : {}),
      ...(query.auditType ? { auditType: { in: ['ANY', query.auditType] } } : {}),
      ...searchFilter(query.search, ['name', 'code', 'category']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditTemplate.findMany({ where, include: COUNTS, orderBy: [{ name: 'asc' }, { version: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.auditTemplate.count({ where }),
    ]);
    return Pagination.of(rows.map(toTemplateSummary), total, query) as unknown as Paginated<AuditTemplateSummary>;
  }

  async get(user: RequestUser, id: string): Promise<AuditTemplateView> {
    const row = await this.prisma.auditTemplate.findFirst({ where: scopeToOrganisation(user.organisationId, { id }), include: { ...COUNTS, ...TEMPLATE_TREE } });
    if (!row) throw new NotFoundException('Template not found.');
    return {
      ...toTemplateSummary(row),
      serviceType: row.serviceType,
      effectiveDate: row.effectiveDate?.toISOString() ?? null,
      reviewDate: row.reviewDate?.toISOString() ?? null,
      sections: toSections(row.sections),
    };
  }

  async create(user: RequestUser, dto: SaveTemplateDto): Promise<AuditTemplateView> {
    this.assertStructure(dto);
    const code = await this.references.next(user.organisationId, 'TPL');
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.auditTemplate.create({ data: { ...this.header(dto), organisationId: user.organisationId, code, createdBy: CreatorHelper.resolve(user) } });
      await this.writeStructure(tx, created.id, dto);
      return created;
    });
    await this.audit.record(user, { action: 'audit.template.created', entityType: 'AuditTemplate', entityId: row.id });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: SaveTemplateDto): Promise<AuditTemplateView> {
    const existing = await this.requireDraft(user, id);
    this.assertStructure(dto);
    await this.prisma.$transaction(async (tx) => {
      await tx.auditTemplate.update({ where: { id: existing.id }, data: { ...this.header(dto), updatedBy: CreatorHelper.resolve(user) } });
      await tx.auditSection.deleteMany({ where: { templateId: id } });
      await this.writeStructure(tx, id, dto);
    });
    await this.audit.record(user, { action: 'audit.template.updated', entityType: 'AuditTemplate', entityId: id });
    return this.get(user, id);
  }

  async publish(user: RequestUser, id: string): Promise<AuditTemplateView> {
    const template = await this.get(user, id);
    if (template.status !== 'DRAFT') throw new ConflictException('Only a draft can be published.');
    const questions = template.sections.flatMap((section) => section.questions);
    if (!questions.some((question) => SCORED_ANSWER_TYPES.includes(question.answerType) && question.weight > 0)) {
      throw new BadRequestException('Add at least one scored question before publishing, so audits can produce a score.');
    }
    await this.prisma.auditTemplate.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: new Date(), publishedById: user.id, effectiveDate: new Date() } });
    // Publishing a newer version retires the previous one for new audits.
    await this.prisma.auditTemplate.updateMany({ where: { organisationId: user.organisationId, code: template.code, status: 'PUBLISHED', id: { not: id } }, data: { status: 'ARCHIVED' } });
    await this.audit.record(user, { action: 'audit.template.published', entityType: 'AuditTemplate', entityId: id });
    return this.get(user, id);
  }

  /** A copy as the next draft version, so a published template can be improved without rewriting history. */
  async newVersion(user: RequestUser, id: string): Promise<AuditTemplateView> {
    const source = await this.get(user, id);
    if (source.status === 'DRAFT') throw new ConflictException('This template is still a draft; edit it directly.');
    const latest = await this.prisma.auditTemplate.findFirst({ where: scopeToOrganisation(user.organisationId, { code: source.code }), orderBy: { version: 'desc' } });
    if (latest.status === 'DRAFT') throw new ConflictException('A newer draft already exists.');
    const positions = new Map(source.sections.flatMap((section) => section.questions).map((question, index) => [question.id, index + 1]));
    const dto: SaveTemplateDto = {
      name: source.name, description: source.description ?? undefined, category: source.category ?? undefined, serviceType: source.serviceType ?? undefined, passMark: source.passMark, auditType: source.auditType,
      sections: source.sections.map((section) => ({
        title: section.title,
        questions: section.questions.map((question) => ({
          ...question,
          guidance: question.guidance ?? undefined,
          options: question.options ?? undefined,
          visibleWhenPosition: question.visibleWhen ? positions.get(question.visibleWhen.questionId) : undefined,
          visibleWhenValue: question.visibleWhen?.value,
        })),
      })),
    };
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.auditTemplate.create({
        data: { ...this.header(dto), organisationId: user.organisationId, code: source.code, version: latest.version + 1, createdBy: CreatorHelper.resolve(user) },
      });
      await this.writeStructure(tx, created.id, dto);
      return created;
    });
    await this.audit.record(user, { action: 'audit.template.versioned', entityType: 'AuditTemplate', entityId: row.id });
    return this.get(user, row.id);
  }

  async archive(user: RequestUser, id: string): Promise<void> {
    await this.get(user, id);
    await this.prisma.auditTemplate.update({ where: { id }, data: { status: 'ARCHIVED' as AuditTemplateStatus, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'audit.template.archived', entityType: 'AuditTemplate', entityId: id });
  }

  private async requireDraft(user: RequestUser, id: string) {
    const row = await this.prisma.auditTemplate.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('Template not found.');
    if (row.status !== 'DRAFT') throw new ForbiddenException('A published template cannot be changed. Create a new version instead.');
    return row;
  }

  private header(dto: SaveTemplateDto) {
    return {
      name: dto.name,
      description: dto.description,
      category: dto.category,
      serviceType: dto.serviceType,
      passMark: dto.passMark,
      auditType: dto.auditType,
      effectiveDate: dto.effectiveDate ? new Date(dto.effectiveDate) : undefined,
      reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : undefined,
    };
  }

  private assertStructure(dto: SaveTemplateDto) {
    const ordered = dto.sections.flatMap((section) => section.questions);
    if (ordered.length === 0) throw new BadRequestException('Add at least one question.');
    for (const [index, question] of ordered.entries()) {
      const isChoice = (CHOICE_ANSWER_TYPES as string[]).includes(question.answerType);
      if (isChoice && (question.options?.length ?? 0) < 2) throw new BadRequestException(`“${question.text}” needs at least two choices.`);
      if (isChoice && new Set(question.options.map((option) => option.label)).size !== question.options.length) throw new BadRequestException(`“${question.text}” has two choices with the same name.`);
      if (question.visibleWhenPosition === undefined && !question.visibleWhenValue) continue;
      this.assertCondition(question, index, ordered);
    }
  }

  /** A condition has to point at an earlier question whose answer can be one of a known set of values. */
  private assertCondition(question: TemplateQuestionDto, index: number, ordered: TemplateQuestionDto[]) {
    const fail = (reason: string) => {
      throw new BadRequestException(`“${question.text}”: ${reason}`);
    };
    if (question.visibleWhenPosition === undefined || !question.visibleWhenValue) fail('choose which question and answer it depends on.');
    if (question.visibleWhenPosition > index) fail('it can only depend on a question that comes before it.');
    if (question.visibleWhenPosition === index + 1) fail('it cannot depend on itself.');
    const parent = ordered[question.visibleWhenPosition - 1];
    if (!parent || !(CONDITION_ANSWER_TYPES as string[]).includes(parent.answerType)) fail('the question it depends on needs a fixed set of answers.');
    const allowed = this.answersOf(parent);
    if (!allowed.includes(question.visibleWhenValue)) fail(`“${question.visibleWhenValue}” is not an answer to the question it depends on.`);
  }

  private answersOf(question: TemplateQuestionDto): string[] {
    const type = question.answerType as AuditAnswerType;
    const fixed = FIXED_ANSWER_OPTIONS[type];
    if (fixed) return fixed.map((option) => option.value);
    if (type === 'RATING_SCALE') return Array.from({ length: RATING_SCALE_MAX }, (_, index) => String(index + 1));
    return (question.options ?? []).map((option) => option.label);
  }

  private async writeStructure(tx: Prisma.TransactionClient, templateId: string, dto: SaveTemplateDto) {
    const createdIds: string[] = [];
    const pending: Array<{ id: string; position: number; value: string }> = [];
    for (const [sectionIndex, section] of dto.sections.entries()) {
      const created = await tx.auditSection.create({ data: { templateId, title: section.title, sortOrder: sectionIndex } });
      for (const [index, question] of section.questions.entries()) {
        const row = await tx.auditQuestion.create({
          data: {
            templateId,
            sectionId: created.id,
            text: question.text,
            guidance: question.guidance,
            answerType: question.answerType as never,
            required: question.required ?? true,
            weight: question.weight ?? 1,
            isCritical: question.isCritical ?? false,
            evidenceRequired: question.evidenceRequired ?? false,
            commentRequiredOnFail: question.commentRequiredOnFail ?? true,
            triggersFinding: question.triggersFinding ?? true,
            options: (CHOICE_ANSWER_TYPES as string[]).includes(question.answerType) ? (question.options as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
            sortOrder: index,
          },
        });
        createdIds.push(row.id);
        if (question.visibleWhenPosition !== undefined && question.visibleWhenValue) pending.push({ id: row.id, position: question.visibleWhenPosition, value: question.visibleWhenValue });
      }
    }
    // Conditions refer to questions by position while editing; now that ids exist, point at them.
    for (const link of pending) {
      await tx.auditQuestion.update({ where: { id: link.id }, data: { visibleWhenQuestionId: createdIds[link.position - 1], visibleWhenValue: link.value } });
    }
  }
}
