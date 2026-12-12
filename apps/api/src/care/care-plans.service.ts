import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  CARE_PLAN_STATUSES,
  CARE_REVIEW_OUTCOME_LABELS,
  hasPermission,
  type ActivityView,
  type CarePlanDetail,
  type CarePlanDomain,
  type CarePlanStatus,
  type CarePlanSummary,
  type CarePlanUsage,
  type CareReviewOutcome,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARE_ACCESS_ACTIONS, CARE_PLAN_ENTITY, CARE_REFERENCE_PREFIX, IN_USE_PLAN_STATUSES, OPEN_PLAN_STATUSES, PLANNABLE_RESIDENT_STATUSES, REVIEW_REMINDER_WINDOW_DAYS } from './constants/care.constants';
import { ApproveCarePlanDto, ArchiveCarePlanDto, CreateCarePlanDto, ListCarePlansDto, RecordCareReviewDto, UpdateCarePlanDto } from './dto/care-plan.dto';
import { approvalBlocker, canMovePlan, canReviewPlan, editBlocker, newVersionBlocker, nextVersionFrom, resolveReviewDate } from './helpers/care-plan-workflow.helper';
import { PLAN_INCLUDE, toPlanSummary, toReviewView } from './helpers/care.mapper';

const IN_USE = IN_USE_PLAN_STATUSES as never[];
const DAY = 86_400_000;

/** Care plans: drafting, approval by a second person, new versions, reviews. Every read is limited to homes where the user holds clinical:view. */
@Injectable()
export class CarePlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListCarePlansDto): Promise<Paginated<CarePlanSummary>> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const soon = new Date(today.getTime() + (REVIEW_REMINDER_WINDOW_DAYS + 1) * DAY);
    const search = query.search?.trim();
    const where = {
      ...scopeToOrganisation(user.organisationId, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(await this.scope.records(user)),
      ...enumFilter(query.status, CARE_PLAN_STATUSES, 'status'),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.domain ? { domain: query.domain } : {}),
      ...(query.mine === 'true' ? { authorId: user.id } : {}),
      ...(query.reviewState === 'OVERDUE' ? { status: { in: IN_USE }, reviewDate: { lt: today } } : {}),
      ...(query.reviewState === 'DUE_SOON' ? { status: { in: IN_USE }, reviewDate: { gte: today, lt: soon } } : {}),
      ...(search
        ? {
            OR: [
              { reference: { contains: search, mode: 'insensitive' as const } },
              { title: { contains: search, mode: 'insensitive' as const } },
              { resident: { OR: [{ firstName: { contains: search, mode: 'insensitive' as const } }, { lastName: { contains: search, mode: 'insensitive' as const } }, { reference: { contains: search, mode: 'insensitive' as const } }] } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.carePlan.findMany({ where, include: PLAN_INCLUDE, orderBy: [{ updatedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.carePlan.count({ where }),
    ]);
    const names = await this.residents.userNames(rows.flatMap((row) => [row.authorId, row.approvedById]));
    return Pagination.of(rows.map((row) => toPlanSummary(row, names, now)), total, query) as unknown as Paginated<CarePlanSummary>;
  }

  /** Each kind of plan (area of care and title) and the residents it is in use for, who wrote each and when it is next reviewed. */
  async usage(user: RequestUser, careHomeId?: string): Promise<CarePlanUsage[]> {
    const rows = await this.prisma.carePlan.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId, {}),
        ...this.access.homeFilter(user, 'clinical:view'),
        ...(await this.scope.records(user)),
        ...(careHomeId ? { careHomeId } : {}),
        status: { in: ['ACTIVE', 'UNDER_REVIEW', 'DRAFT'] },
      } as never,
      include: PLAN_INCLUDE,
      orderBy: [{ domain: 'asc' }, { title: 'asc' }],
      take: 2000,
    });
    const names = await this.residents.userNames(rows.map((row) => row.authorId));
    const groups = new Map<string, CarePlanUsage>();
    for (const row of rows) {
      const key = `${row.domain}|${row.title.trim().toLowerCase()}`;
      const group = groups.get(key) ?? { domain: row.domain, title: row.title.trim(), residentCount: 0, residents: [] };
      group.residents.push({ planId: row.id, residentId: row.residentId, residentName: `${row.resident.firstName} ${row.resident.lastName}`.trim(), residentReference: row.resident.reference, status: row.status as CarePlanStatus, reviewDate: row.reviewDate ? row.reviewDate.toISOString().slice(0, 10) : null, authorName: names.get(row.authorId) ?? 'Unknown' });
      group.residentCount = new Set(group.residents.map((resident) => resident.residentId)).size;
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => b.residentCount - a.residentCount || a.title.localeCompare(b.title));
  }

  async get(user: RequestUser, id: string): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:view');
    const [versionRows, reviewRows, newerDraft] = await Promise.all([this.versionChain(row), this.prisma.careReview.findMany({ where: { carePlanId: id }, orderBy: { reviewedAt: 'desc' } }), this.draftOf(row.id)]);
    const names = await this.residents.userNames([row.authorId, row.approvedById, ...reviewRows.map((review) => review.reviewerId)]);
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planViewed, row.reference);
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    const status = row.status as CarePlanStatus;
    const selfApproval = await this.selfApprovalAllowed(row.careHomeId);
    return {
      ...toPlanSummary(row, names),
      summary: row.summary,
      goals: row.goals,
      interventions: row.interventions,
      risks: row.risks,
      preferences: row.preferences,
      versions: versionRows.map((version) => ({ id: version.id, reference: version.reference, versionNumber: version.versionNumber, status: version.status as CarePlanStatus, approvedAt: version.approvedAt?.toISOString() ?? null, updatedAt: version.updatedAt.toISOString() })),
      reviews: reviewRows.map((review) => toReviewView(review, names)),
      permissions: {
        canEdit: editBlocker({ status }) === null && can('clinical:edit'),
        canSubmit: status === 'DRAFT' && can('clinical:edit'),
        canApprove: approvalBlocker({ status, authorId: row.authorId }, user.id, selfApproval) === null && can('clinical:approve'),
        canReview: canReviewPlan(status) && can('clinical:edit'),
        canArchive: canMovePlan(status, 'ARCHIVED') && can('clinical:approve'),
        canNewVersion: newVersionBlocker({ status }, newerDraft?.reference ?? null) === null && can('clinical:edit'),
      },
    };
  }

  async comments(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.requireRow(user, id, 'clinical:view');
    return this.activity.list(user.organisationId, CARE_PLAN_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    await this.requireRow(user, id, 'clinical:view');
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, body);
    return this.activity.list(user.organisationId, CARE_PLAN_ENTITY, id);
  }

  // ── writing ───────────────────────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateCarePlanDto): Promise<CarePlanDetail> {
    const resident = await this.residents.require(user, dto.residentId, 'clinical:edit', PLANNABLE_RESIDENT_STATUSES);
    if (dto.domain !== 'Other') {
      const existing = await this.prisma.carePlan.findFirst({ where: { organisationId: user.organisationId, residentId: resident.id, domain: dto.domain, status: { in: OPEN_PLAN_STATUSES as never[] } }, select: { reference: true } });
      if (existing) throw new ConflictException(`There is already a "${dto.domain}" plan (${existing.reference}). Write a new version of it instead.`);
    }
    const row = await this.insert(user, resident.careHomeId, { ...dto, residentId: resident.id });
    await this.residents.log(user, resident.id, CARE_ACCESS_ACTIONS.planChanged, `${row.reference} created`);
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateCarePlanDto): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:edit');
    const blocked = editBlocker({ status: row.status as CarePlanStatus });
    if (blocked) throw new ConflictException(blocked);
    await this.prisma.carePlan.update({
      where: { id },
      data: { title: dto.title?.trim(), summary: dto.summary?.trim(), goals: dto.goals?.trim(), interventions: dto.interventions?.trim(), risks: dto.risks?.trim(), preferences: dto.preferences?.trim(), updatedBy: CreatorHelper.resolve(user) },
    });
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, 'Draft updated', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'care.plan.updated', entityType: CARE_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planChanged, `${row.reference} edited`);
    return this.get(user, id);
  }

  /** Asks the people who can approve to look at a draft. The wording never names the resident or the content. */
  async submit(user: RequestUser, id: string): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:edit');
    if (row.status !== 'DRAFT') throw new ConflictException('Only a draft can be sent for approval.');
    const approvers = await this.residents.clinicalLeads(user.organisationId, row.careHomeId, user.id);
    await this.notifications.notify(user.organisationId, approvers, { type: 'care.plan_approval', title: 'A care plan is waiting for approval', body: row.reference, link: this.link(id) });
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, 'Sent for approval', 'STATUS_CHANGE');
    return this.get(user, id);
  }

  async approve(user: RequestUser, id: string, dto: ApproveCarePlanDto): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:approve');
    const blocked = approvalBlocker({ status: row.status as CarePlanStatus, authorId: row.authorId }, user.id, await this.selfApprovalAllowed(row.careHomeId));
    if (blocked) throw new ConflictException(blocked);
    const now = new Date();
    const review = resolveReviewDate(dto.reviewDate ? new Date(dto.reviewDate) : null, row.domain as CarePlanDomain, now);
    if ('error' in review) throw new BadRequestException(review.error);

    const supersededId = row.supersedesId;
    await this.prisma.$transaction([
      this.prisma.carePlan.update({ where: { id }, data: { status: 'ACTIVE', approvedById: user.id, approvedAt: now, startDate: row.startDate ?? now, reviewDate: review.date, updatedBy: CreatorHelper.resolve(user) } }),
      ...(supersededId ? [this.prisma.carePlan.updateMany({ where: { id: supersededId, organisationId: user.organisationId, status: { in: IN_USE } }, data: { status: 'ARCHIVED', updatedBy: CreatorHelper.resolve(user) } })] : []),
    ]);
    if (supersededId) {
      await this.tasks.completeForSource(CARE_PLAN_ENTITY, supersededId, 'CARE');
      await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, supersededId, `Replaced by ${row.reference}`, 'STATUS_CHANGE');
    }
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, dto.comments?.trim() ? `Approved: ${dto.comments.trim()}` : 'Approved and in use', 'STATUS_CHANGE');
    await this.notifications.notify(user.organisationId, [row.authorId], { type: 'care.plan_approved', title: 'A care plan you wrote was approved', body: row.reference, link: this.link(id) });
    await this.auditLog.record(user, { action: 'care.plan.approved', entityType: CARE_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planChanged, `${row.reference} approved`);
    return this.get(user, id);
  }

  async archive(user: RequestUser, id: string, dto: ArchiveCarePlanDto): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:approve');
    if (!canMovePlan(row.status as CarePlanStatus, 'ARCHIVED')) throw new ConflictException('This plan is already archived.');
    await this.prisma.carePlan.update({ where: { id }, data: { status: 'ARCHIVED', updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(CARE_PLAN_ENTITY, id, 'CARE');
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, `Archived: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'care.plan.archived', entityType: CARE_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId });
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planChanged, `${row.reference} archived`);
    return this.get(user, id);
  }

  /** The plan in use stays in use until the new draft is approved. */
  async newVersion(user: RequestUser, id: string): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:edit');
    const draft = await this.draftOf(row.id);
    const blocked = newVersionBlocker({ status: row.status as CarePlanStatus }, draft?.reference ?? null);
    if (blocked) throw new ConflictException(blocked);
    const created = await this.insert(user, row.careHomeId, { residentId: row.residentId, domain: row.domain, title: row.title, summary: row.summary ?? undefined, goals: row.goals ?? undefined, interventions: row.interventions ?? undefined, risks: row.risks ?? undefined, preferences: row.preferences ?? undefined }, nextVersionFrom(row));
    await this.copyActivities(row.id, created.id);
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, `New version started (${created.reference})`, 'STATUS_CHANGE');
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planChanged, `${created.reference} started from ${row.reference}`);
    return this.get(user, created.id);
  }

  async review(user: RequestUser, id: string, dto: RecordCareReviewDto): Promise<CarePlanDetail> {
    const row = await this.requireRow(user, id, 'clinical:edit');
    if (!canReviewPlan(row.status as CarePlanStatus)) throw new ConflictException('Only a plan that is in use can be reviewed.');
    const outcome = dto.outcome as CareReviewOutcome;
    if (outcome !== 'NO_CHANGE' && (dto.notes?.trim().length ?? 0) < 3) throw new BadRequestException('Say what needs to change or why this is being escalated.');
    const now = new Date();
    const next = resolveReviewDate(dto.nextReviewAt ? new Date(dto.nextReviewAt) : null, row.domain as CarePlanDomain, now);
    if ('error' in next) throw new BadRequestException(next.error);

    await this.prisma.$transaction([
      this.prisma.careReview.create({ data: { organisationId: user.organisationId, carePlanId: id, reviewedAt: now, reviewerId: user.id, outcome, notes: dto.notes?.trim() ?? null, nextReviewAt: next.date, residentInvolved: dto.residentInvolved ?? false, familyInvolved: dto.familyInvolved ?? false } }),
      this.prisma.carePlan.update({ where: { id }, data: { status: 'ACTIVE', reviewDate: next.date, updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.tasks.completeForSource(CARE_PLAN_ENTITY, id, 'CARE');
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, id, `Review recorded: ${CARE_REVIEW_OUTCOME_LABELS[outcome]}`, 'STATUS_CHANGE');
    if (outcome === 'ESCALATED') {
      const leads = await this.residents.clinicalLeads(user.organisationId, row.careHomeId, user.id);
      await this.notifications.notify(user.organisationId, leads, { type: 'care.plan_escalated', title: 'A care plan review was escalated', body: row.reference, link: this.link(id) });
    }
    await this.auditLog.record(user, { action: 'care.plan.reviewed', entityType: CARE_PLAN_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { outcome } });
    await this.residents.log(user, row.residentId, CARE_ACCESS_ACTIONS.planChanged, `${row.reference} reviewed`);
    return this.get(user, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async insert(user: RequestUser, careHomeId: string, input: CreateCarePlanDto, version?: { versionNumber: number; supersedesId: string }) {
    const reference = await this.references.next(user.organisationId, CARE_REFERENCE_PREFIX);
    const row = await this.prisma.carePlan.create({
      data: {
        organisationId: user.organisationId,
        careHomeId,
        residentId: input.residentId,
        reference,
        title: input.title.trim(),
        domain: input.domain,
        summary: input.summary?.trim() ?? null,
        goals: input.goals?.trim() ?? null,
        interventions: input.interventions?.trim() ?? null,
        risks: input.risks?.trim() ?? null,
        preferences: input.preferences?.trim() ?? null,
        status: 'DRAFT',
        versionNumber: version?.versionNumber ?? 1,
        supersedesId: version?.supersedesId ?? null,
        authorId: user.id,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, CARE_PLAN_ENTITY, row.id, version ? 'New version drafted' : 'Draft written', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'care.plan.created', entityType: CARE_PLAN_ENTITY, entityId: row.id, careHomeId });
    return row;
  }

  /** Every version of the same plan, newest first, found by following the replaced-by links both ways. */
  private async versionChain(row: { id: string; supersedesId: string | null; organisationId: string }) {
    const chain = new Map<string, any>();
    let olderId = row.supersedesId;
    for (let step = 0; olderId && step < 25; step++) {
      const older = await this.prisma.carePlan.findFirst({ where: { id: olderId, organisationId: row.organisationId } });
      if (!older) break;
      chain.set(older.id, older);
      olderId = older.supersedesId;
    }
    let newerFrom: string[] = [row.id];
    for (let step = 0; newerFrom.length && step < 25; step++) {
      const newer = await this.prisma.carePlan.findMany({ where: { supersedesId: { in: newerFrom }, organisationId: row.organisationId } });
      newer.forEach((plan) => chain.set(plan.id, plan));
      newerFrom = newer.map((plan) => plan.id);
    }
    const self = await this.prisma.carePlan.findFirst({ where: { id: row.id } });
    if (self) chain.set(self.id, self);
    return [...chain.values()].sort((a, b) => b.versionNumber - a.versionNumber);
  }

  /** The new draft starts with the same daily activities, which may then be changed. */
  private async copyActivities(fromPlanId: string, toPlanId: string): Promise<void> {
    const rows = await this.prisma.careActivity.findMany({ where: { carePlanId: fromPlanId, isActive: true } });
    if (!rows.length) return;
    await this.prisma.careActivity.createMany({ data: rows.map((row) => ({ organisationId: row.organisationId, careHomeId: row.careHomeId, residentId: row.residentId, carePlanId: toPlanId, title: row.title, instructions: row.instructions, dueTime: row.dueTime, days: row.days })) });
  }

  private async selfApprovalAllowed(careHomeId: string): Promise<boolean> {
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId }, select: { allowCarePlanSelfApproval: true } });
    return home?.allowCarePlanSelfApproval ?? false;
  }

  private draftOf(planId: string) {
    return this.prisma.carePlan.findFirst({ where: { supersedesId: planId, status: 'DRAFT' }, select: { id: true, reference: true } });
  }

  private async requireRow(user: RequestUser, id: string, key: Parameters<AccessService['homeFilter']>[1]) {
    const row = await this.prisma.carePlan.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, key), ...(await this.scope.records(user)) }, include: PLAN_INCLUDE });
    if (!row) throw new NotFoundException('Care plan not found.');
    return row;
  }

  private link(id: string): string {
    return `/care/plans/detail/?id=${id}`;
  }
}
