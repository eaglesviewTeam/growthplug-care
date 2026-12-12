import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '@growthplug-care/db';
import {
  DEFAULT_CARE_FORMS,
  allQuestions,
  definitionProblems,
  hasPermission,
  type CareFormCategoryView,
  type CareFormDefinition,
  type CareFormDetail,
  type CareFormHistory,
  type CareFormSummary,
  type Paginated,
  type PermissionKey,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CARE_FORM_ENTITY } from './constants/care-form.constants';
import { CreateCareFormCategoryDto, CreateCareFormDto, ListCareFormsDto, UpdateCareFormCategoryDto, UpdateCareFormDto } from './dto/care-form.dto';
import { effectiveForms, readDefinition } from './helpers/care-form-definition.helper';
import { toFormSummary } from './helpers/care-form.mapper';

/** The form builder: categories and forms for the whole organisation, with copies a care home can change for itself. */
@Injectable()
export class CareFormsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async categories(user: RequestUser, careHomeId?: string): Promise<CareFormCategoryView[]> {
    const home = this.viewableHome(user, careHomeId);
    const rows = await this.prisma.careFormCategory.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), OR: [{ careHomeId: null }, ...(home ? [{ careHomeId: home }] : [])] },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    const forms = await this.effective(user.organisationId as string, home);
    return rows.map((row) => ({ id: row.id, name: row.name, careHomeId: row.careHomeId, sortOrder: row.sortOrder, formCount: forms.filter((form) => form.categoryId === row.id).length }));
  }

  async createCategory(user: RequestUser, dto: CreateCareFormCategoryDto) {
    const careHomeId = await this.requireScope(user, dto.careHomeId);
    await this.assertCategoryName(user.organisationId as string, careHomeId, dto.name);
    await this.prisma.careFormCategory.create({ data: { organisationId: user.organisationId as string, careHomeId, name: dto.name.trim(), sortOrder: 100 } });
    return this.categories(user, careHomeId ?? undefined);
  }

  async updateCategory(user: RequestUser, id: string, dto: UpdateCareFormCategoryDto) {
    const row = await this.requireCategory(user, id);
    await this.requireScope(user, row.careHomeId ?? undefined);
    if (dto.name && dto.name.trim() !== row.name) await this.assertCategoryName(row.organisationId, row.careHomeId, dto.name);
    await this.prisma.careFormCategory.update({ where: { id }, data: { name: dto.name?.trim(), sortOrder: dto.sortOrder } });
    return this.categories(user, row.careHomeId ?? undefined);
  }

  async removeCategory(user: RequestUser, id: string) {
    const row = await this.requireCategory(user, id);
    await this.requireScope(user, row.careHomeId ?? undefined);
    if (await this.prisma.careForm.count({ where: { categoryId: id, deletedAt: null } })) throw new ConflictException('Move or remove the forms in this category first.');
    await this.prisma.careFormCategory.update({ where: { id }, data: { deletedAt: new Date() } });
    return this.categories(user, row.careHomeId ?? undefined);
  }

  async list(user: RequestUser, query: ListCareFormsDto): Promise<Paginated<CareFormSummary>> {
    const home = this.viewableHome(user, query.careHomeId);
    const search = query.search?.trim().toLowerCase();
    const rows = (await this.effective(user.organisationId as string, home))
      .filter((row) => (!query.categoryId || row.categoryId === query.categoryId) && (!query.stage || (row.stages?.length ? row.stages : [row.stage]).includes(query.stage)))
      .filter((row) => (!query.status || row.status === query.status) && (!search || row.name.toLowerCase().includes(search)))
      .sort((a, b) => a.category.sortOrder - b.category.sortOrder || a.category.name.localeCompare(b.category.name) || a.name.localeCompare(b.name));
    const page = rows.slice(query.skip, query.skip + (query.limit ?? 20));
    const names = await this.homeNames(user.organisationId as string);
    const people = await this.userNames(page.map((row) => row.approverId));
    return Pagination.of(page.map((row) => toFormSummary(row, names, people)), rows.length, query) as unknown as Paginated<CareFormSummary>;
  }

  async get(user: RequestUser, id: string): Promise<CareFormDetail> {
    const row = await this.requireForm(user, id);
    const names = await this.homeNames(row.organisationId);
    const canEdit = this.canConfigure(user, row.careHomeId);
    return {
      ...toFormSummary(row, names, await this.userNames([row.approverId])),
      draft: row.draftDefinition as unknown as CareFormDefinition,
      permissions: { canEdit, canCustomise: row.careHomeId === null && hasPermission(user.access, 'clinical:configure'), canRemove: canEdit && (row.careHomeId !== null || row.version === 0) },
    };
  }

  async create(user: RequestUser, dto: CreateCareFormDto): Promise<CareFormDetail> {
    const careHomeId = await this.requireScope(user, dto.careHomeId);
    await this.requireUsableCategory(user, dto.categoryId, careHomeId);
    const definition: CareFormDefinition = { sections: [{ id: randomUUID(), title: 'Questions', questions: [] }] };
    const row = await this.prisma.careForm.create({
      data: { organisationId: user.organisationId as string, careHomeId, categoryId: dto.categoryId, key: randomUUID(), name: dto.name.trim(), description: dto.description?.trim() || null, stage: dto.stages[0], stages: [...new Set(dto.stages)], ...(await this.approvalData(user, dto)), applicability: dto.applicability, draftDefinition: definition as never, createdBy: CreatorHelper.resolve(user) },
    });
    await this.record(user, 'care.form.created', row);
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateCareFormDto): Promise<CareFormDetail> {
    const row = await this.requireEditable(user, id);
    if (dto.categoryId) await this.requireUsableCategory(user, dto.categoryId, row.careHomeId);
    await this.prisma.careForm.update({
      where: { id },
      data: { categoryId: dto.categoryId, name: dto.name?.trim(), description: dto.description?.trim(), ...(dto.stages ? { stage: dto.stages[0], stages: [...new Set(dto.stages)] } : {}), ...(await this.approvalData(user, dto, row)), applicability: dto.applicability, ...(dto.definition ? { draftDefinition: readDefinition(dto.definition) as never } : {}), updatedBy: CreatorHelper.resolve(user) },
    });
    await this.record(user, 'care.form.updated', row);
    return this.get(user, id);
  }

  /** Publishing makes the draft the version carers fill in. Answers already recorded keep the version they used. */
  async publish(user: RequestUser, id: string): Promise<CareFormDetail> {
    const row = await this.requireEditable(user, id);
    const definition = row.draftDefinition as unknown as CareFormDefinition;
    const problems = definitionProblems(definition);
    if (problems.length) throw new BadRequestException(problems.join(' '));
    await this.prisma.careForm.update({ where: { id }, data: { publishedDefinition: definition as never, status: 'PUBLISHED', version: row.version + 1, publishedAt: new Date(), publishedById: user.id, updatedBy: CreatorHelper.resolve(user) } });
    await this.record(user, 'care.form.published', row);
    return this.get(user, id);
  }

  /** Gives a home its own copy of an organisation form to change. */
  async customise(user: RequestUser, id: string, careHomeId: string): Promise<CareFormDetail> {
    const row = await this.requireForm(user, id);
    if (row.careHomeId) throw new ConflictException('This is already a care home copy.');
    await this.requireScope(user, careHomeId);
    const existing = await this.prisma.careForm.findFirst({ where: { organisationId: row.organisationId, careHomeId, key: row.key, deletedAt: null }, select: { id: true } });
    if (existing) return this.get(user, existing.id);
    const copy = await this.prisma.careForm.create({
      data: { organisationId: row.organisationId, careHomeId, categoryId: row.categoryId, key: row.key, name: row.name, description: row.description, stage: row.stage, stages: row.stages, approvalRequired: row.approvalRequired, approverType: row.approverType, approverId: row.approverId, applicability: row.applicability, status: row.status, version: row.version, draftDefinition: row.draftDefinition as never, publishedDefinition: (row.publishedDefinition ?? undefined) as never, publishedAt: row.publishedAt, publishedById: row.publishedById, createdBy: CreatorHelper.resolve(user) },
    });
    await this.record(user, 'care.form.customised', copy);
    return this.get(user, copy.id);
  }

  async setHidden(user: RequestUser, id: string, hidden: boolean): Promise<CareFormDetail> {
    const row = await this.requireEditable(user, id);
    await this.prisma.careForm.update({ where: { id }, data: { status: hidden ? 'HIDDEN' : row.version > 0 ? 'PUBLISHED' : 'DRAFT', updatedBy: CreatorHelper.resolve(user) } });
    await this.record(user, hidden ? 'care.form.hidden' : 'care.form.shown', row);
    return this.get(user, id);
  }

  /** Removes a home copy (the organisation form applies again) or an organisation form never published. */
  async remove(user: RequestUser, id: string): Promise<{ removed: true }> {
    const row = await this.requireEditable(user, id);
    if (!row.careHomeId && row.version > 0) throw new ConflictException('A published organisation form cannot be removed. Switch it off instead.');
    await this.prisma.careForm.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.record(user, 'care.form.removed', row);
    return { removed: true };
  }

  /** Adds any of GrowthPlug's default forms the organisation does not have yet, ready to use. */
  async installDefaults(user: RequestUser): Promise<{ added: number }> {
    await this.requireScope(user, undefined);
    const organisationId = user.organisationId as string;
    const existing = await this.prisma.careForm.findMany({ where: { organisationId, careHomeId: null, deletedAt: null }, select: { key: true } });
    const have = new Set(existing.map((row) => row.key));
    const missing = DEFAULT_CARE_FORMS.filter((form) => !have.has(form.key));
    for (const [index, form] of missing.entries()) {
      const category =
        (await this.prisma.careFormCategory.findFirst({ where: { organisationId, careHomeId: null, name: form.category, deletedAt: null } })) ??
        (await this.prisma.careFormCategory.create({ data: { organisationId, name: form.category, sortOrder: index } }));
      await this.prisma.careForm.create({
        data: { organisationId, categoryId: category.id, key: form.key, name: form.name, stage: form.stage, stages: [form.stage], applicability: form.applicability, status: 'PUBLISHED', version: 1, draftDefinition: form.definition as never, publishedDefinition: form.definition as never, publishedAt: new Date(), publishedById: user.id, createdBy: CreatorHelper.resolve(user) },
      });
    }
    if (missing.length) await this.auditLog.record(user, { action: 'care.form.defaults_added', entityType: CARE_FORM_ENTITY, entityId: organisationId, metadata: { added: missing.length } });
    return { added: missing.length };
  }

  /** The forms a care home actually uses (or the organisation's own when no home is given). */
  async effective(organisationId: string, careHomeId: string | null) {
    const rows = await this.prisma.careForm.findMany({
      where: { organisationId, deletedAt: null, OR: [{ careHomeId: null }, ...(careHomeId ? [{ careHomeId }] : [])] },
      include: { category: { select: { name: true, sortOrder: true } } },
    });
    return effectiveForms(rows, careHomeId).map((row) => ({ ...row, questionCount: allQuestions(row.draftDefinition as unknown as CareFormDefinition).length }));
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private viewableHome(user: RequestUser, careHomeId?: string): string | null {
    if (!careHomeId) return null;
    const keys: PermissionKey[] = ['clinical:view', 'clinical:create'];
    if (!keys.some((key) => hasPermission(user.access, key, careHomeId))) throw new NotFoundException('Care home not found.');
    return careHomeId;
  }

  private canConfigure(user: RequestUser, careHomeId: string | null): boolean {
    return careHomeId ? hasPermission(user.access, 'clinical:configure', careHomeId) : user.access.organisation.includes('clinical:configure');
  }

  /** Organisation forms affect every home, so they need the permission organisation-wide. */
  /** The approval settings from a form's details, checked so a named approver is a real person in this organisation. */
  private async approvalData(user: RequestUser, dto: { approvalRequired?: boolean; approverType?: string; approverId?: string }, current?: { approvalRequired: boolean; approverType: string; approverId: string | null }) {
    const approvalRequired = dto.approvalRequired ?? current?.approvalRequired ?? true;
    const approverType = dto.approverType ?? current?.approverType ?? 'MANAGER';
    let approverId = dto.approverId ?? current?.approverId ?? null;
    if (!approvalRequired || approverType !== 'PERSON') approverId = null;
    if (approvalRequired && approverType === 'PERSON') {
      if (!approverId) throw new BadRequestException('Choose who approves this form.');
      if (!(await this.prisma.user.count({ where: { id: approverId, organisationId: user.organisationId as string, deletedAt: null } }))) throw new BadRequestException('That person is not in your organisation.');
    }
    return { approvalRequired, approverType, approverId };
  }

  private async userNames(ids: (string | null)[]): Promise<Map<string, string>> {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (!wanted.length) return new Map();
    const people = await this.prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, firstName: true, lastName: true } });
    return new Map(people.map((person) => [person.id, `${person.firstName} ${person.lastName}`.trim()]));
  }

  /** When the form was made and by whom, every published version that has been filled in, and who has filled it. */
  async history(user: RequestUser, id: string): Promise<CareFormHistory> {
    const row = await this.requireForm(user, id);
    const [responses, changes] = await Promise.all([
      this.prisma.careFormResponse.findMany({ where: { organisationId: row.organisationId, formKey: row.key }, orderBy: { submittedAt: 'desc' }, take: 200 }),
      this.prisma.auditLog.findMany({ where: { organisationId: row.organisationId, entityType: CARE_FORM_ENTITY, entityId: id }, orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);
    const people = await this.prisma.resident.findMany({ where: { id: { in: [...new Set(responses.map((entry) => entry.residentId))] } }, select: { id: true, firstName: true, lastName: true } });
    const residentNames = new Map(people.map((person) => [person.id, `${person.firstName} ${person.lastName}`.trim()]));
    const names = await this.userNames([row.publishedById]);
    const created = (row.createdBy ?? {}) as { name?: string; displayName?: string };
    const byVersion = new Map<number, { fills: number; firstUsedAt: Date }>();
    for (const entry of responses) {
      const seen = byVersion.get(entry.formVersion);
      byVersion.set(entry.formVersion, { fills: (seen?.fills ?? 0) + 1, firstUsedAt: seen && seen.firstUsedAt < entry.submittedAt ? seen.firstUsedAt : entry.submittedAt });
    }
    return {
      createdAt: row.createdAt.toISOString(),
      createdByName: created.name ?? created.displayName ?? null,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      publishedByName: row.publishedById ? names.get(row.publishedById) ?? null : null,
      currentVersion: row.version,
      versions: [...byVersion.entries()].sort((a, b) => b[0] - a[0]).map(([version, value]) => ({ version, fills: value.fills, firstUsedAt: value.firstUsedAt.toISOString() })),
      fills: responses.map((entry) => ({ id: entry.id, residentId: entry.residentId, residentName: residentNames.get(entry.residentId) ?? 'Unknown', version: entry.formVersion, status: entry.status, submittedByName: entry.submittedByName, submittedAt: entry.submittedAt.toISOString() })),
      changes: changes.map((entry) => ({ action: entry.action, byName: entry.actorName, at: entry.createdAt.toISOString() })),
    };
  }

  private async requireScope(user: RequestUser, careHomeId?: string): Promise<string | null> {
    this.access.assertHome(user, 'clinical:configure', careHomeId);
    if (!careHomeId) return null;
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId, organisationId: user.organisationId as string }, select: { id: true } });
    if (!home) throw new NotFoundException('Care home not found.');
    return home.id;
  }

  private async requireForm(user: RequestUser, id: string) {
    const row = await this.prisma.careForm.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), deletedAt: null }, include: { category: { select: { name: true, sortOrder: true } } } });
    if (!row) throw new NotFoundException('Form not found.');
    this.viewableHome(user, row.careHomeId ?? undefined);
    return { ...row, questionCount: allQuestions(row.draftDefinition as unknown as CareFormDefinition).length };
  }

  private async requireEditable(user: RequestUser, id: string) {
    const row = await this.requireForm(user, id);
    this.access.assertHome(user, 'clinical:configure', row.careHomeId);
    return row;
  }

  private async requireCategory(user: RequestUser, id: string) {
    const row = await this.prisma.careFormCategory.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), deletedAt: null } });
    if (!row) throw new NotFoundException('Category not found.');
    return row;
  }

  private async requireUsableCategory(user: RequestUser, id: string, careHomeId: string | null) {
    const category = await this.requireCategory(user, id);
    if (category.careHomeId && category.careHomeId !== careHomeId) throw new BadRequestException('That category belongs to another care home.');
  }

  private async assertCategoryName(organisationId: string, careHomeId: string | null, name: string) {
    const clash = await this.prisma.careFormCategory.findFirst({ where: { organisationId, deletedAt: null, name: { equals: name.trim(), mode: 'insensitive' }, OR: [{ careHomeId: null }, { careHomeId }] } });
    if (clash) throw new ConflictException('There is already a category with that name.');
  }

  private async homeNames(organisationId: string): Promise<Map<string, string>> {
    const homes = await this.prisma.careHome.findMany({ where: { organisationId }, select: { id: true, name: true } });
    return new Map(homes.map((home) => [home.id, home.name]));
  }

  private record(user: RequestUser, action: string, row: { id: string; careHomeId: string | null; name: string }) {
    return this.auditLog.record(user, { action, entityType: CARE_FORM_ENTITY, entityId: row.id, careHomeId: row.careHomeId ?? undefined, metadata: { name: row.name } });
  }
}
