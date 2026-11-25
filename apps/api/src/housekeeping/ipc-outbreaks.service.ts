import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ACTIVE_OUTBREAK_STATUSES,
  OUTBREAK_STATUSES,
  hasPermission,
  type IpcOutbreakCreated,
  type IpcOutbreakDetail,
  type IpcOutbreakSummary,
  type OutbreakStatus,
  type Paginated,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { OUTBREAK_ENTITY, OUTBREAK_REFERENCE_PREFIX } from './constants/housekeeping.constants';
import { AuthorityReportDto, CreateOutbreakDto, ListOutbreaksDto, TransitionOutbreakDto, UpdateOutbreakDto } from './dto/housekeeping.dto';
import { OUTBREAK_INCLUDE, toOutbreakSummary } from './helpers/housekeeping.mapper';
import { assertTransition, nextStatuses } from './helpers/outbreak-workflow.helper';
import { loadUserNames } from './helpers/user-names.helper';

const outbreakLink = (id: string) => `/housekeeping/outbreaks/detail/?id=${id}`;

/**
 * Infection outbreaks. Only counts of people affected are kept, never who they are: the record is about
 * the home's response. Notifications and tasks carry the reference and nothing about the infection's victims.
 */
@Injectable()
export class IpcOutbreaksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: RequestUser, query: ListOutbreaksDto): Promise<Paginated<IpcOutbreakSummary>> {
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, OUTBREAK_STATUSES, 'status'),
      ...dateRangeFilter(query, 'startedAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.type ? { type: query.type as never } : {}),
      ...(query.active === 'true' ? { status: { in: ACTIVE_OUTBREAK_STATUSES as never[] } } : {}),
      ...(query.awaitingAuthorityReport === 'true' ? { status: { in: ['CONFIRMED', 'CONTAINED'] as never[] }, reportedToAuthorityAt: null } : {}),
      ...searchFilter(query.search, ['reference', 'title', 'area']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.ipcOutbreak.findMany({ where, include: OUTBREAK_INCLUDE, orderBy: [{ startedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.ipcOutbreak.count({ where }),
    ]);
    const names = await loadUserNames(this.prisma, rows.map((row) => row.leadId));
    return Pagination.of(rows.map((row) => toOutbreakSummary(row, names)), total, query) as unknown as Paginated<IpcOutbreakSummary>;
  }

  async get(user: RequestUser, id: string): Promise<IpcOutbreakDetail> {
    const row = await this.requireRow(user, id);
    const names = await loadUserNames(this.prisma, [row.leadId]);
    const status = row.status as OutbreakStatus;
    const can = (key: 'housekeeping:edit' | 'housekeeping:close') => hasPermission(user.access, key, row.careHomeId);
    const open = status !== 'CLOSED';
    return {
      ...toOutbreakSummary(row, names),
      controlMeasures: row.controlMeasures,
      authorityReference: row.authorityReference,
      leadId: row.leadId,
      containedAt: row.containedAt?.toISOString() ?? null,
      closedAt: row.closedAt?.toISOString() ?? null,
      closureNotes: row.closureNotes,
      lessonsLearned: row.lessonsLearned,
      permissions: {
        canEdit: open && can('housekeeping:edit'),
        canClose: open && can('housekeeping:close'),
        nextStatuses: nextStatuses(status).filter((next) => (next === 'CLOSED' ? can('housekeeping:close') : can('housekeeping:edit'))),
      },
    };
  }

  /** Anyone who can do housekeeping work may raise a suspected outbreak; they need view access to read it back. */
  async create(user: RequestUser, dto: CreateOutbreakDto): Promise<IpcOutbreakCreated> {
    this.access.assertHome(user, 'housekeeping:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const startedAt = dto.startedAt ? new Date(dto.startedAt) : new Date();
    if (startedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The start date cannot be in the future.');
    if (dto.leadId) await this.assertLead(user.organisationId, dto.leadId, home.id);
    const reference = await this.references.next(user.organisationId, OUTBREAK_REFERENCE_PREFIX);
    const row = await this.prisma.ipcOutbreak.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        type: dto.type as never,
        title: dto.title.trim(),
        startedAt,
        area: dto.area?.trim() || null,
        residentsAffected: dto.residentsAffected ?? 0,
        staffAffected: dto.staffAffected ?? 0,
        controlMeasures: dto.controlMeasures?.trim() || null,
        isolationInPlace: dto.isolationInPlace ?? false,
        leadId: dto.leadId ?? null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    const leads = await this.access.usersWithPermission(user.organisationId, 'housekeeping:close', home.id);
    await this.notifications.notify(user.organisationId, [...leads, ...(home.homeManagerId ? [home.homeManagerId] : [])].filter((id) => id !== user.id), {
      type: 'ipc.outbreak_raised',
      title: 'A possible infection outbreak needs attention',
      body: reference,
      link: outbreakLink(row.id),
    });
    if (dto.leadId) await this.assignLeadTask(user, row.id, reference, dto.leadId, home.id);
    await this.activity.add(user, user.organisationId, OUTBREAK_ENTITY, row.id, 'Outbreak raised as suspected', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'ipc.outbreak.created', entityType: OUTBREAK_ENTITY, entityId: row.id, careHomeId: home.id });
    return { id: hasPermission(user.access, 'housekeeping:view', home.id) ? row.id : null, reference };
  }

  async update(user: RequestUser, id: string, dto: UpdateOutbreakDto): Promise<IpcOutbreakDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'housekeeping:edit', row.careHomeId);
    if (row.status === 'CLOSED') throw new ConflictException('This outbreak is closed.');
    if (dto.leadId && dto.leadId !== row.leadId) {
      await this.assertLead(user.organisationId, dto.leadId, row.careHomeId);
      await this.assignLeadTask(user, id, row.reference, dto.leadId, row.careHomeId);
    }
    await this.prisma.ipcOutbreak.update({
      where: { id },
      data: {
        type: dto.type as never,
        title: dto.title?.trim(),
        area: dto.area?.trim(),
        residentsAffected: dto.residentsAffected,
        staffAffected: dto.staffAffected,
        controlMeasures: dto.controlMeasures?.trim(),
        isolationInPlace: dto.isolationInPlace,
        leadId: dto.leadId,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'ipc.outbreak.updated', entityType: OUTBREAK_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async transition(user: RequestUser, id: string, dto: TransitionOutbreakDto): Promise<IpcOutbreakDetail> {
    const row = await this.requireRow(user, id);
    const to = dto.status as OutbreakStatus;
    this.access.assertHome(user, to === 'CLOSED' ? 'housekeeping:close' : 'housekeeping:edit', row.careHomeId);
    const controlMeasures = dto.controlMeasures?.trim() || row.controlMeasures;
    const closureNotes = dto.closureNotes?.trim() || row.closureNotes;
    const lessonsLearned = dto.lessonsLearned?.trim() || row.lessonsLearned;
    assertTransition({ from: row.status as OutbreakStatus, to, controlMeasures, closureNotes, lessonsLearned });
    const now = new Date();
    await this.prisma.ipcOutbreak.update({
      where: { id },
      data: {
        status: to as never,
        controlMeasures,
        closureNotes: to === 'CLOSED' ? closureNotes : undefined,
        lessonsLearned: to === 'CLOSED' ? lessonsLearned : undefined,
        containedAt: to === 'CONTAINED' ? now : to === 'CONFIRMED' ? null : undefined,
        closedAt: to === 'CLOSED' ? now : undefined,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    if (to === 'CLOSED') await this.tasks.completeForSource(OUTBREAK_ENTITY, id, 'HOUSEKEEPING');
    if (to === 'CONFIRMED') await this.notifyConfirmed(user, row);
    await this.activity.add(user, user.organisationId, OUTBREAK_ENTITY, id, `Status changed to ${to.toLowerCase()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: `ipc.outbreak.${to.toLowerCase()}`, entityType: OUTBREAK_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** Records that the outbreak was reported to the authority (for example the local health protection team). */
  async recordAuthorityReport(user: RequestUser, id: string, dto: AuthorityReportDto): Promise<IpcOutbreakDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'housekeeping:edit', row.careHomeId);
    if (row.status === 'CLOSED') throw new ConflictException('This outbreak is closed.');
    const reportedAt = new Date(dto.reportedAt);
    if (reportedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The report date cannot be in the future.');
    await this.prisma.ipcOutbreak.update({ where: { id }, data: { reportedToAuthorityAt: reportedAt, authorityReference: dto.reference?.trim() || null, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, OUTBREAK_ENTITY, id, 'Reported to the authority', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'ipc.outbreak.authority_reported', entityType: OUTBREAK_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, OUTBREAK_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, OUTBREAK_ENTITY, id, body);
    return this.activity.list(user.organisationId, OUTBREAK_ENTITY, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private visibleTo(user: RequestUser) {
    return scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'housekeeping:view'));
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.ipcOutbreak.findFirst({ where: { ...this.visibleTo(user), id }, include: OUTBREAK_INCLUDE });
    if (!row) throw new NotFoundException('Outbreak not found.');
    return row;
  }

  private async assertLead(organisationId: string, leadId: string, careHomeId: string) {
    const people = await this.access.usersWithPermission(organisationId, 'housekeeping:edit', careHomeId);
    if (!people.includes(leadId)) throw new BadRequestException('The lead must be someone who can manage infection control in this home.');
  }

  private async assignLeadTask(user: RequestUser, id: string, reference: string, leadId: string, careHomeId: string) {
    await this.prisma.task.updateMany({ where: { sourceType: OUTBREAK_ENTITY, sourceId: id, type: 'HOUSEKEEPING', status: { in: ['OPEN', 'IN_PROGRESS'] } }, data: { status: 'CANCELLED' } });
    await this.tasks.createRecord(user.organisationId, { type: 'HOUSEKEEPING', title: 'Lead the infection control response', description: reference, careHomeId, assigneeId: leadId, sourceType: OUTBREAK_ENTITY, sourceId: id }, user);
    await this.notifications.notify(user.organisationId, [leadId].filter((person) => person !== user.id), { type: 'ipc.lead_assigned', title: 'You are leading an infection control response', body: reference, link: outbreakLink(id) });
  }

  /** Confirmation means the authority will usually need to be told, so the people who manage the home are reminded. */
  private async notifyConfirmed(user: RequestUser, row: { id: string; reference: string; careHomeId: string; reportedToAuthorityAt: Date | null }) {
    if (row.reportedToAuthorityAt) return;
    const home = await this.prisma.careHome.findFirst({ where: { id: row.careHomeId }, select: { homeManagerId: true } });
    const leads = await this.access.usersWithPermission(user.organisationId, 'housekeeping:close', row.careHomeId);
    await this.notifications.notify(user.organisationId, [...leads, ...(home?.homeManagerId ? [home.homeManagerId] : [])].filter((id) => id !== user.id), {
      type: 'ipc.outbreak_confirmed',
      title: 'A confirmed outbreak may need reporting to the authority',
      body: row.reference,
      link: outbreakLink(row.id),
    });
  }
}
