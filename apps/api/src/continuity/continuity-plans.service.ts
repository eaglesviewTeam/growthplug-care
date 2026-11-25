import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type ContinuityPlanDetail, type ContinuityPlanSummary, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { assertUsersBelongToOrganisation } from '../common/helpers/user-reference.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import {
  CONTINUITY_PLAN_ENTITY,
  CONTINUITY_REFERENCE_PREFIX,
  DEFAULT_PLAN_REVIEW_INTERVAL_DAYS,
  DEFAULT_PLAN_TEST_INTERVAL_DAYS,
  PLAN_DUE_SOON_DAYS,
} from './constants/continuity.constants';
import { ApprovePlanDto, ArchivePlanDto, ContinuityContactDto, CreatePlanDto, ExercisePlanDto, ListPlansDto, SaveContactsDto, UpdatePlanDto } from './dto/continuity.dto';
import { ContinuityNamesService } from './continuity-names.service';
import { addDays } from './helpers/continuity-due.helper';
import { approvalDecision, baseReference, isVersionOf, newVersionDecision, nextVersionNumber, versionReference, versionsToArchive } from './helpers/continuity-plan-version.helper';
import { PLAN_INCLUDE, toContact, toPlanSummary } from './helpers/continuity.mapper';
import { CONTINUITY_PLAN_STATUSES } from '@growthplug-care/shared-types';

const CONTENT_FIELDS = ['type', 'title', 'scenario', 'content'] as const;

/** Plans live as numbered versions: a draft is approved by someone else, and approval retires the version it replaces. */
@Injectable()
export class ContinuityPlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly actions: ActionsService,
    private readonly names: ContinuityNamesService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListPlansDto): Promise<Paginated<ContinuityPlanSummary>> {
    const now = new Date();
    const soon = addDays(now, PLAN_DUE_SOON_DAYS);
    const and: object[] = [this.visibleTo(user)];
    if (query.careHomeId) and.push({ OR: [{ careHomeId: query.careHomeId }, { careHomeId: null }] });
    if (query.reviewDue === 'true') and.push({ status: 'ACTIVE', reviewDate: { lte: soon } });
    if (query.testDue === 'true') and.push({ status: 'ACTIVE', OR: [{ lastTestedAt: null }, { nextTestDue: { lte: soon } }] });
    const where = {
      organisationId: user.organisationId,
      ...(query.status ? enumFilter(query.status, CONTINUITY_PLAN_STATUSES, 'status') : { status: { not: 'ARCHIVED' as never } }),
      ...(query.type ? { type: query.type as never } : {}),
      AND: [...and, searchFilter(query.search, ['title', 'reference', 'scenario'])],
    };
    const [rows, total] = await Promise.all([
      this.prisma.continuityPlan.findMany({ where, include: PLAN_INCLUDE, orderBy: [{ type: 'asc' }, { title: 'asc' }, { versionNumber: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.continuityPlan.count({ where }),
    ]);
    const owners = await this.names.namesFor(rows.map((row) => row.ownerId));
    return Pagination.of(rows.map((row) => toPlanSummary(row, owners, now)), total, query) as unknown as Paginated<ContinuityPlanSummary>;
  }

  async get(user: RequestUser, id: string): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id, true);
    const base = baseReference(row.reference);
    const [contacts, siblings] = await Promise.all([
      this.prisma.continuityContact.findMany({ where: { planId: id }, orderBy: [{ priority: 'asc' }, { name: 'asc' }] }),
      this.siblingsOf(user.organisationId, base),
    ]);
    const createdById = typeof row.createdBy === 'object' && row.createdBy ? (row.createdBy as { id?: string }).id : undefined;
    const names = await this.names.namesFor([row.ownerId, createdById]);
    const decision = approvalDecision({ status: row.status as never, ownerId: row.ownerId, createdBy: row.createdBy }, user.id);
    const can = (key: Parameters<typeof hasPermission>[1]) => this.can(user, key, row.careHomeId);
    const canApproveRole = can('continuity:approve');
    return {
      ...toPlanSummary(row, names),
      scenario: row.scenario,
      content: row.content,
      contacts: contacts.map(toContact),
      versions: siblings.map((sibling) => ({ id: sibling.id, reference: sibling.reference, versionNumber: sibling.versionNumber, status: sibling.status as never, updatedAt: sibling.updatedAt.toISOString() })),
      createdByName: createdById ? (names.get(createdById) ?? null) : null,
      permissions: {
        canEdit: row.status === 'DRAFT' && can('continuity:edit'),
        canEditContacts: row.status !== 'ARCHIVED' && can('continuity:edit'),
        canApprove: row.status === 'DRAFT' && canApproveRole && decision.ok,
        approveBlockedReason: row.status === 'DRAFT' && canApproveRole && !decision.ok ? decision.reason : null,
        canCreateVersion: can('continuity:edit') && newVersionDecision({ status: row.status as never }, siblings.map((sibling) => ({ id: sibling.id, status: sibling.status as never, versionNumber: sibling.versionNumber }))).ok,
        canArchive: row.status !== 'ARCHIVED' && canApproveRole,
        canExercise: row.status === 'ACTIVE' && can('continuity:edit'),
      },
    };
  }

  /** Counts for the dashboard, limited to homes the user may see. Plans for the whole organisation count once for everyone. */
  async stats(user: RequestUser, homeIds: string[]) {
    const now = new Date();
    const soon = addDays(now, PLAN_DUE_SOON_DAYS);
    const base = { organisationId: user.organisationId, status: 'ACTIVE' as never, OR: [{ careHomeId: { in: homeIds } }, { careHomeId: null }] };
    const [activePlans, plansNeverTested, reviewsDue] = await Promise.all([
      this.prisma.continuityPlan.count({ where: base }),
      this.prisma.continuityPlan.count({ where: { ...base, lastTestedAt: null } }),
      this.prisma.continuityPlan.count({ where: { ...base, reviewDate: { lte: soon } } }),
    ]);
    return { activePlans, plansNeverTested, reviewsDue };
  }

  // ── writing ───────────────────────────────────────────────────────────────
  async create(user: RequestUser, dto: CreatePlanDto): Promise<ContinuityPlanDetail> {
    this.access.assertHome(user, 'continuity:create', dto.careHomeId ?? null);
    if (dto.careHomeId) await this.assertHomeExists(user.organisationId, dto.careHomeId);
    const ownerId = dto.ownerId ?? user.id;
    await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [ownerId]);
    const reference = await this.references.next(user.organisationId, CONTINUITY_REFERENCE_PREFIX);
    const row = await this.prisma.continuityPlan.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId ?? null,
        reference,
        type: dto.type as never,
        title: dto.title.trim(),
        scenario: dto.scenario?.trim() || null,
        content: dto.content?.trim() || null,
        ownerId,
        status: 'DRAFT',
        versionNumber: 1,
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : null,
        nextTestDue: dto.nextTestDue ? new Date(dto.nextTestDue) : null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    if (dto.contacts?.length) await this.writeContacts(user.organisationId, row.id, dto.contacts);
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, row.id, 'Draft created', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'continuity.plan.created', entityType: CONTINUITY_PLAN_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdatePlanDto): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    if (row.status === 'ARCHIVED') throw new ConflictException('An archived plan cannot be changed.');
    if (row.status === 'ACTIVE' && CONTENT_FIELDS.some((field) => dto[field] !== undefined)) {
      throw new ConflictException('A live plan cannot be edited directly. Start a new version, change that, and have it approved.');
    }
    if (dto.ownerId) await assertUsersBelongToOrganisation(this.prisma, user.organisationId, [dto.ownerId]);
    await this.prisma.continuityPlan.update({
      where: { id },
      data: {
        type: dto.type as never,
        title: dto.title?.trim(),
        scenario: dto.scenario?.trim(),
        content: dto.content?.trim(),
        ownerId: dto.ownerId,
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : undefined,
        nextTestDue: dto.nextTestDue ? new Date(dto.nextTestDue) : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'continuity.plan.updated', entityType: CONTINUITY_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Contact numbers change often, so they can be corrected on a live plan without a new version. */
  async saveContacts(user: RequestUser, id: string, dto: SaveContactsDto): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    if (row.status === 'ARCHIVED') throw new ConflictException('An archived plan cannot be changed.');
    await this.prisma.$transaction([
      this.prisma.continuityContact.deleteMany({ where: { planId: id } }),
      this.prisma.continuityContact.createMany({ data: this.contactRows(user.organisationId, id, dto.contacts) }),
    ]);
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, id, `Contact list updated (${dto.contacts.length} contacts)`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'continuity.plan.contacts', entityType: CONTINUITY_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { count: dto.contacts.length } });
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string, dto: ApprovePlanDto): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:approve', row.careHomeId);
    const decision = approvalDecision({ status: row.status as never, ownerId: row.ownerId, createdBy: row.createdBy }, user.id);
    if (!decision.ok) throw new ConflictException(decision.reason);
    const now = new Date();
    const siblings = await this.siblingsOf(user.organisationId, baseReference(row.reference));
    const retired = versionsToArchive(siblings.map((sibling) => ({ id: sibling.id, status: sibling.status as never, versionNumber: sibling.versionNumber })), id);
    await this.prisma.$transaction([
      ...(retired.length ? [this.prisma.continuityPlan.updateMany({ where: { id: { in: retired } }, data: { status: 'ARCHIVED' } })] : []),
      this.prisma.continuityPlan.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          reviewDate: row.reviewDate ?? addDays(now, DEFAULT_PLAN_REVIEW_INTERVAL_DAYS),
          nextTestDue: row.nextTestDue ?? addDays(now, DEFAULT_PLAN_TEST_INTERVAL_DAYS),
          updatedBy: CreatorHelper.resolve(user),
        },
      }),
    ]);
    const note = dto.comments?.trim();
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, id, `Approved by ${user.name}${note ? `: ${note}` : ''}`, 'STATUS_CHANGE');
    for (const retiredId of retired) await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, retiredId, `Replaced by version ${row.versionNumber}`, 'STATUS_CHANGE');
    const createdById = typeof row.createdBy === 'object' && row.createdBy ? (row.createdBy as { id?: string }).id : undefined;
    await this.notifications.notify(user.organisationId, [row.ownerId, ...(createdById ? [createdById] : [])].filter((person) => person !== user.id), {
      type: 'continuity.plan_approved',
      title: 'A continuity plan was approved',
      body: row.reference,
      link: `/continuity/detail/?id=${id}`,
    });
    await this.auditLog.record(user, { action: 'continuity.plan.approved', entityType: CONTINUITY_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async newVersion(user: RequestUser, id: string): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    const base = baseReference(row.reference);
    const siblings = await this.siblingsOf(user.organisationId, base);
    const decision = newVersionDecision({ status: row.status as never }, siblings.map((sibling) => ({ id: sibling.id, status: sibling.status as never, versionNumber: sibling.versionNumber })));
    if (!decision.ok) throw new ConflictException(decision.reason);
    const versionNumber = nextVersionNumber(siblings.map((sibling) => ({ id: sibling.id, status: sibling.status as never, versionNumber: sibling.versionNumber })));
    const contacts = await this.prisma.continuityContact.findMany({ where: { planId: id } });
    const created = await this.prisma.continuityPlan.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: row.careHomeId,
        reference: versionReference(base, versionNumber),
        type: row.type,
        title: row.title,
        scenario: row.scenario,
        content: row.content,
        ownerId: row.ownerId,
        status: 'DRAFT',
        versionNumber,
        lastTestedAt: row.lastTestedAt,
        nextTestDue: row.nextTestDue,
        reviewDate: row.reviewDate,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    if (contacts.length) await this.prisma.continuityContact.createMany({ data: contacts.map((contact) => ({ organisationId: user.organisationId, planId: created.id, name: contact.name, role: contact.role, phone: contact.phone, email: contact.email, priority: contact.priority })) });
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, created.id, `Version ${versionNumber} started from version ${row.versionNumber}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'continuity.plan.version_started', entityType: CONTINUITY_PLAN_ENTITY, entityId: created.id, careHomeId: row.careHomeId });
    return this.get(user, created.id);
  }

  async archive(user: RequestUser, id: string, dto: ArchivePlanDto): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:approve', row.careHomeId);
    if (row.status === 'ARCHIVED') throw new ConflictException('This plan is already archived.');
    await this.prisma.continuityPlan.update({ where: { id }, data: { status: 'ARCHIVED', updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, id, `Archived${dto.reason?.trim() ? `: ${dto.reason.trim()}` : ''}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'continuity.plan.archived', entityType: CONTINUITY_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Records that the plan was walked through or tested, which resets its test date. */
  async exercise(user: RequestUser, id: string, dto: ExercisePlanDto): Promise<ContinuityPlanDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'continuity:edit', row.careHomeId);
    if (row.status !== 'ACTIVE') throw new ConflictException('Only a live plan can be tested.');
    const performedAt = dto.performedAt ? new Date(dto.performedAt) : new Date();
    if (performedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The date of the test cannot be in the future.');
    if (dto.raiseAction && dto.outcome === 'FAIL' && row.careHomeId) this.access.assertHome(user, 'correctiveAction:create', row.careHomeId);
    await this.prisma.continuityPlan.update({
      where: { id },
      data: { lastTestedAt: performedAt, nextTestDue: dto.nextTestDue ? new Date(dto.nextTestDue) : addDays(performedAt, DEFAULT_PLAN_TEST_INTERVAL_DAYS), updatedBy: CreatorHelper.resolve(user) },
    });
    const note = dto.notes?.trim();
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, id, `Plan tested: ${dto.outcome === 'PASS' ? 'worked as intended' : 'problems found'}${note ? `. ${note}` : ''}`, 'STATUS_CHANGE');
    if (dto.outcome === 'FAIL' && dto.raiseAction && row.careHomeId) {
      await this.actions.create(user, { careHomeId: row.careHomeId, title: `Put right: ${row.title}`.slice(0, 160), description: note || `The test of ${row.reference} found problems.`, sourceType: 'MANUAL', priority: 'HIGH' });
    }
    await this.auditLog.record(user, { action: 'continuity.plan.tested', entityType: CONTINUITY_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { outcome: dto.outcome } });
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id, true);
    return this.activity.list(user.organisationId, CONTINUITY_PLAN_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id, true);
    await this.activity.add(user, user.organisationId, CONTINUITY_PLAN_ENTITY, id, body);
    return this.activity.list(user.organisationId, CONTINUITY_PLAN_ENTITY, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Plans for a home and plans for the whole organisation are both visible to anyone who can view continuity in that home. */
  visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'continuity:view');
    return scope.all ? {} : { OR: [{ careHomeId: null }, { careHomeId: { in: scope.homeIds } }] };
  }

  private can(user: RequestUser, key: Parameters<typeof hasPermission>[1], careHomeId: string | null): boolean {
    return careHomeId ? hasPermission(user.access, key, careHomeId) : user.access.organisation.includes(key);
  }

  private async requireRow(user: RequestUser, id: string, viewing = false) {
    const row = await this.prisma.continuityPlan.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...(viewing ? this.visibleTo(user) : {}) }, include: PLAN_INCLUDE });
    if (!row) throw new NotFoundException('Plan not found.');
    if (!viewing && row.careHomeId && !hasPermission(user.access, 'continuity:view', row.careHomeId)) throw new NotFoundException('Plan not found.');
    return row;
  }

  private async siblingsOf(organisationId: string, base: string) {
    const rows = await this.prisma.continuityPlan.findMany({ where: { organisationId, reference: { startsWith: base } }, orderBy: { versionNumber: 'asc' } });
    return rows.filter((row) => isVersionOf(row.reference, base));
  }

  private async assertHomeExists(organisationId: string, careHomeId: string) {
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(organisationId, { id: careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
  }

  private contactRows(organisationId: string, planId: string, contacts: ContinuityContactDto[]) {
    return contacts.map((contact, index) => ({ organisationId, planId, name: contact.name.trim(), role: contact.role?.trim() || null, phone: contact.phone.trim(), email: contact.email?.trim() || null, priority: contact.priority ?? index + 1 }));
  }

  private writeContacts(organisationId: string, planId: string, contacts: ContinuityContactDto[]) {
    return this.prisma.continuityContact.createMany({ data: this.contactRows(organisationId, planId, contacts) });
  }
}
