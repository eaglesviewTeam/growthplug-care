import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  SAFEGUARDING_STATUSES,
  hasPermission,
  type ActivityView,
  type Paginated,
  type RequestUser,
  type SafeguardingAccessEntryView,
  type SafeguardingDetail,
  type SafeguardingReferralStatus,
  type SafeguardingStats,
  type SafeguardingStatus,
  type SafeguardingSummary,
  type SafeguardingRaised,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import {
  SAFEGUARDING_DETAIL_LINK,
  SAFEGUARDING_ENTITY,
  SAFEGUARDING_NOTIFICATION_TITLE,
  SAFEGUARDING_REFERENCE_PREFIX,
  SAFEGUARDING_TASK_TITLE,
} from './constants/safeguarding.constants';
import { AssignLeadDto, ListSafeguardingDto, RaiseConcernDto, TransitionDto, UpdateConcernDto, UpdateReferralDto } from './dto/safeguarding.dto';
import { SAFEGUARDING_INCLUDE, toSafeguardingDetail, toSafeguardingSummary } from './helpers/safeguarding.mapper';
import { checkEditableFields, checkReferral, checkTransition, transitionPermission } from './helpers/safeguarding-workflow.helper';
import { SafeguardingHistoryService } from './safeguarding-history.service';

/**
 * Restricted case handling. Reading needs safeguarding:view in the case's home; a case the
 * viewer cannot see is reported as missing. Notifications and tasks carry only the reference.
 */
@Injectable()
export class SafeguardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly history: SafeguardingHistoryService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListSafeguardingDto): Promise<Paginated<SafeguardingSummary>> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + 86_400_000);
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, SAFEGUARDING_STATUSES, 'status'),
      ...(query.referralStatus ? { referralStatus: query.referralStatus as never } : {}),
      ...(query.severity ? { severity: query.severity as never } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.leadId ? { leadId: query.leadId } : {}),
      ...(query.category ? { concernCategory: query.category } : {}),
      ...(query.mine === 'true' ? { leadId: user.id } : {}),
      ...(query.unassigned === 'true' ? { leadId: null, status: { not: 'CLOSED' as never } } : {}),
      ...(query.reviewDue === 'true' ? { status: { not: 'CLOSED' as never }, reviewDate: { lt: tomorrow } } : {}),
      ...searchFilter(query.search, ['reference', 'individualName', 'concernCategory']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.safeguardingCase.findMany({ where, include: SAFEGUARDING_INCLUDE, orderBy: [{ raisedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.safeguardingCase.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toSafeguardingSummary(row, today)), total, query) as unknown as Paginated<SafeguardingSummary>;
  }

  /** Opening a case is itself recorded. */
  async get(user: RequestUser, id: string): Promise<SafeguardingDetail> {
    const detail = await this.detail(user, id);
    await this.history.record(user, id, 'VIEWED');
    return detail;
  }

  /** The same counts across every home the user may read. */
  statsForUser(user: RequestUser): Promise<SafeguardingStats> {
    const scope = this.access.scope(user, 'safeguarding:view');
    return this.stats(user, scope.all ? user.access.allHomeIds : scope.homeIds);
  }

  /** Counts only, for the dashboard. Callers include this only for people who hold safeguarding:view. */
  async stats(user: RequestUser, homeIds: string[]): Promise<SafeguardingStats> {
    const tomorrow = new Date(startOfUtcDay().getTime() + 86_400_000);
    const open = { ...this.visibleTo(user), careHomeId: { in: homeIds }, status: { not: 'CLOSED' as never } };
    const [openCount, awaitingAssignment, referralsPending, reviewsDue] = await Promise.all([
      this.prisma.safeguardingCase.count({ where: open }),
      this.prisma.safeguardingCase.count({ where: { ...open, leadId: null } }),
      this.prisma.safeguardingCase.count({ where: { ...open, referralStatus: 'PENDING' } }),
      this.prisma.safeguardingCase.count({ where: { ...open, reviewDate: { lt: tomorrow } } }),
    ]);
    return { open: openCount, awaitingAssignment, referralsPending, reviewsDue };
  }

  async accessHistory(user: RequestUser, id: string, query: PaginationOptionsDto): Promise<Paginated<SafeguardingAccessEntryView>> {
    const row = await this.requireRow(user, id);
    if (!this.canViewHistory(user, row.careHomeId)) throw new NotFoundException('Case not found.');
    return this.history.accessHistory(user.organisationId, id, query);
  }

  async conversation(user: RequestUser, id: string): Promise<ActivityView[]> {
    const row = await this.requireRow(user, id);
    await this.history.record(user, id, 'ACTIVITY_VIEWED');
    return this.history.conversation(user.organisationId, id, row, this.canSeeReporter(user, row.careHomeId));
  }

  // ── raising ───────────────────────────────────────────────────────────────
  /** Anyone allowed to raise a concern can; they only get the case back if they may also read it. */
  async raise(user: RequestUser, dto: RaiseConcernDto): Promise<SafeguardingRaised> {
    this.access.assertHome(user, 'safeguarding:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const reference = await this.references.next(user.organisationId, SAFEGUARDING_REFERENCE_PREFIX);
    const row = await this.prisma.safeguardingCase.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        reference,
        concernCategory: dto.concernCategory,
        individualName: dto.individualName.trim(),
        individualReference: dto.individualReference?.trim() || null,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : null,
        description: dto.description.trim(),
        protectiveActions: dto.protectiveActions?.trim() || null,
        isConfidential: dto.isConfidential ?? false,
        severity: (dto.severity ?? 'MEDIUM') as never,
        reporterId: user.id,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.record(user, row.id, 'CREATED');
    const recipients = await this.responders(user.organisationId, dto.careHomeId);
    await this.notifications.notify(user.organisationId, recipients.filter((id) => id !== user.id), { type: 'safeguarding.raised', title: SAFEGUARDING_NOTIFICATION_TITLE, body: reference, link: `${SAFEGUARDING_DETAIL_LINK}${row.id}` });
    await this.auditLog.record(user, { action: 'safeguarding.raised', entityType: SAFEGUARDING_ENTITY, entityId: row.id, careHomeId: dto.careHomeId, metadata: { reference } });
    return { id: hasPermission(user.access, 'safeguarding:view', dto.careHomeId) ? row.id : null, reference };
  }

  // ── working a case ────────────────────────────────────────────────────────
  async update(user: RequestUser, id: string, dto: UpdateConcernDto): Promise<SafeguardingDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'safeguarding:edit', row.careHomeId);
    const locked = checkEditableFields(row.status as SafeguardingStatus, dto);
    if (locked) throw new ConflictException(locked);
    await this.prisma.safeguardingCase.update({
      where: { id },
      data: {
        concernCategory: dto.concernCategory,
        individualName: dto.individualName?.trim(),
        individualReference: dto.individualReference?.trim(),
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : undefined,
        description: dto.description?.trim(),
        protectiveActions: dto.protectiveActions?.trim(),
        severity: dto.severity as never,
        riskAssessment: dto.riskAssessment?.trim(),
        investigationNotes: dto.investigationNotes?.trim(),
        followUpActions: dto.followUpActions?.trim(),
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.record(user, id, 'UPDATED', `Changed: ${Object.keys(dto).join(', ')}`);
    await this.auditLog.record(user, { action: 'safeguarding.updated', entityType: SAFEGUARDING_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { fields: Object.keys(dto) } });
    return this.detail(user, id);
  }

  async transition(user: RequestUser, id: string, dto: TransitionDto): Promise<SafeguardingDetail> {
    const row = await this.requireRow(user, id);
    const target = dto.status as SafeguardingStatus;
    this.access.assertHome(user, transitionPermission(row.status as SafeguardingStatus, target), row.careHomeId);
    const problem = checkTransition(
      { status: row.status as SafeguardingStatus, leadId: row.leadId, referralStatus: row.referralStatus as SafeguardingReferralStatus, outcome: row.outcome },
      { target, comments: dto.comments, outcome: dto.outcome },
    );
    if (problem) throw new ConflictException(problem);
    const closing = target === 'CLOSED';
    const reopening = row.status === 'CLOSED';
    await this.prisma.safeguardingCase.update({
      where: { id },
      data: {
        status: target as never,
        outcome: dto.outcome?.trim() || undefined,
        ...(closing ? { closedAt: new Date(), closedById: user.id, closureComments: dto.comments?.trim() } : {}),
        ...(reopening ? { closedAt: null, closedById: null } : {}),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    if (closing) await this.tasks.completeForSource(SAFEGUARDING_ENTITY, id, 'SAFEGUARDING');
    await this.history.addEntry(user, id, `Status changed to ${target.replace('_', ' ').toLowerCase()}`, 'STATUS_CHANGE');
    if (dto.comments?.trim() && !closing) await this.history.addEntry(user, id, dto.comments.trim());
    await this.history.record(user, id, 'STATUS_CHANGED', `${row.status} to ${target}`);
    if (row.leadId && row.leadId !== user.id) {
      await this.notifications.notify(user.organisationId, [row.leadId], { type: 'safeguarding.updated', title: SAFEGUARDING_NOTIFICATION_TITLE, body: row.reference, link: `${SAFEGUARDING_DETAIL_LINK}${id}` });
    }
    await this.auditLog.record(user, { action: 'safeguarding.status_changed', entityType: SAFEGUARDING_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { from: row.status, to: target } });
    return this.detail(user, id);
  }

  async assignLead(user: RequestUser, id: string, dto: AssignLeadDto): Promise<SafeguardingDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'safeguarding:assign', row.careHomeId);
    if (row.status === 'CLOSED') throw new ConflictException('This case is closed. Reopen it to change the lead.');
    const eligible = await this.access.usersWithPermission(user.organisationId, 'safeguarding:view', row.careHomeId);
    if (!eligible.includes(dto.leadId)) throw new BadRequestException('Choose someone who is authorised to handle safeguarding for this home.');
    if (dto.leadId === row.leadId) return this.detail(user, id);
    await this.prisma.safeguardingCase.update({ where: { id }, data: { leadId: dto.leadId, updatedBy: CreatorHelper.resolve(user) } });
    await this.prisma.task.updateMany({ where: { sourceType: SAFEGUARDING_ENTITY, sourceId: id, type: 'SAFEGUARDING', status: { in: ['OPEN', 'IN_PROGRESS'] } }, data: { status: 'CANCELLED' } });
    await this.tasks.createRecord(user.organisationId, { type: 'SAFEGUARDING', title: SAFEGUARDING_TASK_TITLE, description: row.reference, careHomeId: row.careHomeId, assigneeId: dto.leadId, sourceType: SAFEGUARDING_ENTITY, sourceId: id }, user);
    await this.notifications.notify(user.organisationId, [dto.leadId], { type: 'safeguarding.assigned', title: SAFEGUARDING_NOTIFICATION_TITLE, body: row.reference, link: `${SAFEGUARDING_DETAIL_LINK}${id}` });
    await this.history.addEntry(user, id, 'A safeguarding lead was assigned', 'STATUS_CHANGE');
    await this.history.record(user, id, 'LEAD_ASSIGNED');
    await this.auditLog.record(user, { action: 'safeguarding.lead_assigned', entityType: SAFEGUARDING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.detail(user, id);
  }

  async updateReferral(user: RequestUser, id: string, dto: UpdateReferralDto): Promise<SafeguardingDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'safeguarding:edit', row.careHomeId);
    const problem = checkReferral(row.referralStatus as SafeguardingReferralStatus, { status: dto.status as SafeguardingReferralStatus, agency: dto.agency, referralDate: dto.referralDate, notes: dto.notes });
    if (problem) throw new ConflictException(problem);
    await this.prisma.safeguardingCase.update({
      where: { id },
      data: {
        referralStatus: dto.status as never,
        referralAgency: dto.agency?.trim() || null,
        referralReference: dto.reference?.trim() || null,
        referralDate: dto.referralDate ? new Date(dto.referralDate) : null,
        referralNotes: dto.notes?.trim() || null,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.addEntry(user, id, `Referral status changed to ${dto.status.replace('_', ' ').toLowerCase()}`, 'STATUS_CHANGE');
    await this.history.record(user, id, 'REFERRAL_UPDATED', `${row.referralStatus} to ${dto.status}`);
    await this.auditLog.record(user, { action: 'safeguarding.referral_updated', entityType: SAFEGUARDING_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { to: dto.status } });
    return this.detail(user, id);
  }

  async addComment(user: RequestUser, id: string, body: string): Promise<ActivityView[]> {
    const row = await this.requireRow(user, id);
    await this.history.addEntry(user, id, body.trim());
    await this.history.record(user, id, 'COMMENTED');
    return this.history.conversation(user.organisationId, id, row, this.canSeeReporter(user, row.careHomeId));
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  /** Rows the user may read: their organisation, in homes where they hold safeguarding:view. */
  private visibleTo(user: RequestUser) {
    return scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'safeguarding:view'));
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.safeguardingCase.findFirst({ where: { ...this.visibleTo(user), id }, include: SAFEGUARDING_INCLUDE });
    if (!row) throw new NotFoundException('Case not found.');
    return row;
  }

  private canSeeReporter(user: RequestUser, careHomeId: string) {
    return hasPermission(user.access, 'safeguarding:assign', careHomeId);
  }

  private canViewHistory(user: RequestUser, careHomeId: string) {
    return hasPermission(user.access, 'safeguarding:assign', careHomeId) || hasPermission(user.access, 'safeguarding:configure', careHomeId);
  }

  /** People who triage new concerns: those who assign, or failing that anyone who may read cases in the home. */
  private async responders(organisationId: string, careHomeId: string): Promise<string[]> {
    const assigners = await this.access.usersWithPermission(organisationId, 'safeguarding:assign', careHomeId);
    return assigners.length ? assigners : this.access.usersWithPermission(organisationId, 'safeguarding:view', careHomeId);
  }

  private async detail(user: RequestUser, id: string): Promise<SafeguardingDetail> {
    const row = await this.requireRow(user, id);
    const [actions, closer] = await Promise.all([
      this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'SAFEGUARDING', sourceId: id }, select: { id: true, reference: true, status: true }, orderBy: { createdAt: 'asc' } }),
      row.closedById ? this.prisma.user.findFirst({ where: { id: row.closedById }, select: { displayName: true } }) : null,
    ]);
    const open = row.status !== 'CLOSED';
    return toSafeguardingDetail(row, {
      today: startOfUtcDay(),
      canSeeReporter: this.canSeeReporter(user, row.careHomeId),
      closedByName: closer?.displayName ?? null,
      linkedActions: actions,
      permissions: {
        canEdit: open && hasPermission(user.access, 'safeguarding:edit', row.careHomeId),
        canAssign: open && hasPermission(user.access, 'safeguarding:assign', row.careHomeId),
        canClose: hasPermission(user.access, 'safeguarding:close', row.careHomeId),
        canViewHistory: this.canViewHistory(user, row.careHomeId),
        canRaiseAction: hasPermission(user.access, 'correctiveAction:create', row.careHomeId),
      },
    });
  }
}
