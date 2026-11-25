import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { hasPermission, INCIDENT_STATUSES, type IncidentCreated, type IncidentDetail, type IncidentPermissions, type IncidentStats, type IncidentSummary, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { EDITABLE_INCIDENT_STATUSES, INCIDENT_ENTITY, INCIDENT_REFERENCE_PREFIX, OPEN_INCIDENT_STATUSES, STANDARD_TRIAGE_DUE_DAYS } from './constants/incident.constants';
import { ListIncidentsDto, ReportIncidentDto, UpdateIncidentDto } from './dto/incident.dto';
import { IncidentCategoriesService } from './incident-categories.service';
import { IncidentEscalationService } from './incident-escalation.service';
import { cleanExternalNotifications, cleanPeople, cleanWitnesses, INCIDENT_INCLUDE, readExternalNotifications, readPeople, readWitnesses, toIncidentSummary } from './helpers/incident.mapper';

const WORKABLE_ACTION_STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'REJECTED', 'REOPENED'] as never[];
const CLOCK_SKEW_MS = 5 * 60_000;

/** Reporting incidents and reading them back. The workflow steps live in IncidentWorkflowService. */
@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly categories: IncidentCategoriesService,
    private readonly escalation: IncidentEscalationService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListIncidentsDto): Promise<Paginated<IncidentSummary>> {
    const now = new Date();
    const lateBefore = new Date(now.getTime() - 24 * 3_600_000);
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, INCIDENT_STATUSES, 'status'),
      ...(query.severity ? { severity: query.severity as never } : {}),
      ...(query.kind ? { kind: query.kind as never } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.investigatorId ? { investigatorId: query.investigatorId } : {}),
      ...(query.open === 'true' ? { status: { in: OPEN_INCIDENT_STATUSES as unknown as never[] } } : {}),
      ...(query.triageLate === 'true' ? { status: 'REPORTED' as never, reportedAt: { lt: lateBefore } } : {}),
      ...dateRangeFilter(query, 'incidentAt'),
      ...searchFilter(query.search, ['title', 'reference', 'location']),
    };
    const mine = query.mine === 'true' ? { AND: [{ OR: [{ investigatorId: user.id }, { reporterId: user.id }] }] } : {};
    const [rows, total] = await Promise.all([
      this.prisma.incident.findMany({ where: { ...where, ...mine }, include: INCIDENT_INCLUDE, orderBy: [{ incidentAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.incident.count({ where: { ...where, ...mine } }),
    ]);
    return Pagination.of(rows.map((row) => toIncidentSummary(row, now)), total, query) as unknown as Paginated<IncidentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<IncidentDetail> {
    const now = new Date();
    const row = await this.prisma.incident.findFirst({ where: { ...this.visibleTo(user), id }, include: INCIDENT_INCLUDE });
    if (!row) throw new NotFoundException('Incident not found.');
    const [closer, actions, plan] = await Promise.all([
      row.closedById ? this.prisma.user.findFirst({ where: { id: row.closedById }, select: { displayName: true } }) : null,
      this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'INCIDENT', sourceId: id }, select: { id: true, reference: true, status: true, title: true }, orderBy: { createdAt: 'asc' } }),
      this.escalation.planFor({ organisationId: user.organisationId, categoryId: row.categoryId, severity: row.severity }),
    ]);
    const externalNotifications = readExternalNotifications(row.externalNotifications);
    return {
      ...toIncidentSummary(row, now),
      location: row.location,
      description: row.description,
      peopleInvolved: readPeople(row.peopleInvolved),
      witnesses: readWitnesses(row.witnesses),
      immediateActions: row.immediateActions,
      injuryDetails: row.injuryDetails,
      potentialConsequences: row.potentialConsequences,
      investigationFindings: row.investigationFindings,
      rootCause: row.rootCause,
      lessonsLearned: row.lessonsLearned,
      externalNotifications,
      requiresExternalReview: plan.requireExternalReview && !externalNotifications.length && row.status !== 'CLOSED',
      closedAt: row.closedAt?.toISOString() ?? null,
      closedByName: closer?.displayName ?? null,
      closureComments: row.closureComments,
      linkedActions: actions.map((action) => ({ id: action.id, reference: action.reference, status: action.status, title: action.title })),
      permissions: this.permissionsFor(user, row),
    };
  }

  /** Counts for dashboards, limited to the homes given. */
  async stats(user: RequestUser, homeIds: string[]): Promise<IncidentStats> {
    const base = { ...scopeToOrganisation(user.organisationId), careHomeId: { in: homeIds } };
    const open = { status: { in: OPEN_INCIDENT_STATUSES as unknown as never[] } };
    const [openCount, awaitingTriage, critical, awaitingReview, overdueActions] = await Promise.all([
      this.prisma.incident.count({ where: { ...base, ...open } }),
      this.prisma.incident.count({ where: { ...base, status: { in: ['REPORTED', 'TRIAGE'] } } }),
      this.prisma.incident.count({ where: { ...base, ...open, severity: 'CRITICAL' } }),
      this.prisma.incident.count({ where: { ...base, status: 'REVIEW' } }),
      this.prisma.correctiveAction.count({ where: { ...base, sourceType: 'INCIDENT', status: { in: WORKABLE_ACTION_STATUSES }, dueDate: { lt: startOfUtcDay() } } }),
    ]);
    return { open: openCount, awaitingTriage, critical, awaitingReview, overdueActions };
  }

  /** Homes the user may read incidents in, for the stats endpoint. */
  homeIdsFor(user: RequestUser): string[] {
    const scope = this.access.scope(user, 'incident:view');
    return scope.all ? user.access.allHomeIds : scope.homeIds;
  }

  // ── reporting and editing ─────────────────────────────────────────────────
  async report(user: RequestUser, dto: ReportIncidentDto): Promise<IncidentCreated> {
    this.access.assertHome(user, 'incident:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    await this.categories.ensureDefaults(user.organisationId);
    if (!(await this.categories.requireActive(user.organisationId, dto.categoryId))) throw new BadRequestException('Choose one of the listed categories.');
    const incidentAt = this.parseIncidentTime(dto.incidentAt);

    const reference = await this.references.next(user.organisationId, INCIDENT_REFERENCE_PREFIX);
    const row = await this.prisma.incident.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        kind: (dto.kind ?? 'INCIDENT') as never,
        categoryId: dto.categoryId,
        title: dto.title.trim(),
        incidentAt,
        location: dto.location?.trim() || null,
        description: dto.description.trim(),
        peopleInvolved: (cleanPeople(dto.peopleInvolved) ?? []) as never,
        witnesses: (cleanWitnesses(dto.witnesses) ?? []) as never,
        immediateActions: dto.immediateActions?.trim() || null,
        injuryDetails: dto.injuryDetails?.trim() || null,
        potentialConsequences: dto.potentialConsequences?.trim() || null,
        externalNotifications: (cleanExternalNotifications(dto.externalNotifications) ?? []) as never,
        severity: dto.severity as never,
        reporterId: user.id,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, INCIDENT_ENTITY, row.id, 'Reported', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'incident.reported', entityType: INCIDENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { severity: row.severity } });

    const escalated = await this.escalation.apply(user, row);
    if (!escalated) await this.askForTriage(user, row, home.homeManagerId);
    return { id: row.id, reference: row.reference };
  }

  async update(user: RequestUser, id: string, dto: UpdateIncidentDto): Promise<IncidentDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'incident:edit', row.careHomeId);
    if (!(EDITABLE_INCIDENT_STATUSES as readonly string[]).includes(row.status)) throw new ConflictException('This incident is closed and cannot be changed.');
    if (dto.categoryId && dto.categoryId !== row.categoryId && !(await this.categories.requireActive(user.organisationId, dto.categoryId))) throw new BadRequestException('Choose one of the listed categories.');
    const updated = await this.prisma.incident.update({
      where: { id },
      data: {
        kind: dto.kind as never,
        categoryId: dto.categoryId,
        title: dto.title?.trim(),
        incidentAt: dto.incidentAt ? this.parseIncidentTime(dto.incidentAt) : undefined,
        location: dto.location?.trim(),
        description: dto.description?.trim(),
        peopleInvolved: cleanPeople(dto.peopleInvolved) as never,
        witnesses: cleanWitnesses(dto.witnesses) as never,
        immediateActions: dto.immediateActions?.trim(),
        injuryDetails: dto.injuryDetails?.trim(),
        potentialConsequences: dto.potentialConsequences?.trim(),
        externalNotifications: cleanExternalNotifications(dto.externalNotifications) as never,
        severity: dto.severity as never,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    if (dto.severity && dto.severity !== row.severity) {
      await this.activity.add(user, user.organisationId, INCIDENT_ENTITY, id, `Severity changed from ${row.severity.toLowerCase()} to ${dto.severity.toLowerCase()}`, 'STATUS_CHANGE');
      await this.escalation.apply(user, updated);
    }
    await this.auditLog.record(user, { action: 'incident.updated', entityType: INCIDENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, INCIDENT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, INCIDENT_ENTITY, id, body);
    return this.activity.list(user.organisationId, INCIDENT_ENTITY, id);
  }

  // ── shared with the workflow ──────────────────────────────────────────────
  /** Incident readers see their homes; an investigator always sees what they were given. */
  visibleTo(user: RequestUser) {
    const scope = this.access.scope(user, 'incident:view');
    return {
      ...scopeToOrganisation(user.organisationId),
      ...(scope.all ? {} : { OR: [{ careHomeId: { in: scope.homeIds } }, { investigatorId: user.id }] }),
    };
  }

  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.incident.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Incident not found.');
    return row;
  }

  permissionsFor(user: RequestUser, row: { status: string; careHomeId: string; investigatorId: string | null }): IncidentPermissions {
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    const isOpen = (OPEN_INCIDENT_STATUSES as readonly string[]).includes(row.status);
    const notInvestigator = row.investigatorId !== user.id;
    return {
      canEdit: isOpen && can('incident:edit'),
      canStartTriage: row.status === 'REPORTED' && can('incident:assign'),
      canCompleteTriage: ['REPORTED', 'TRIAGE'].includes(row.status) && can('incident:assign'),
      canSubmitInvestigation: row.status === 'INVESTIGATION' && (row.investigatorId === user.id || can('incident:edit')),
      canReview: row.status === 'REVIEW' && can('incident:close') && notInvestigator,
      canClose: row.status === 'ACTION_MANAGEMENT' && can('incident:close') && notInvestigator,
      canRaiseAction: isOpen && can('correctiveAction:create'),
    };
  }

  private parseIncidentTime(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Enter a valid date and time for the incident.');
    if (date.getTime() > Date.now() + CLOCK_SKEW_MS) throw new BadRequestException('The incident cannot be in the future.');
    return date;
  }

  /** A task and a plain notification for whoever triages in that home. */
  private async askForTriage(user: RequestUser, row: { id: string; organisationId: string; careHomeId: string; title: string }, homeManagerId: string | null) {
    const triagers = await this.access.usersWithPermission(row.organisationId, 'incident:assign', row.careHomeId);
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + STANDARD_TRIAGE_DUE_DAYS);
    const assignee = homeManagerId && triagers.includes(homeManagerId) ? homeManagerId : (triagers[0] ?? null);
    await this.tasks.createRecord(row.organisationId, { type: 'INCIDENT', title: `Triage incident: ${row.title}`, careHomeId: row.careHomeId, assigneeId: assignee, dueDate: due, sourceType: INCIDENT_ENTITY, sourceId: row.id }, user);
    await this.notifications.notify(row.organisationId, triagers.filter((id) => id !== user.id), { type: 'incident.reported', title: 'A new incident was reported', link: `/incidents/detail/?id=${row.id}` });
  }
}
