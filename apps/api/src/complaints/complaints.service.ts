import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  hasPermission,
  type ComplaintCreated,
  type ComplaintDetail,
  type ComplaintStats,
  type ComplaintStatus,
  type ComplaintSummary,
  type LinkedActionView,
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
import { COMPLAINT_ENTITY, COMPLAINT_REFERENCE_PREFIX, OPEN_COMPLAINT_STATUSES } from './constants/complaint.constants';
import { CreateComplaintDto, ListComplaintsDto, UpdateComplaintDto } from './dto/complaint.dto';
import { deadlineWhere, deadlinesFor } from './helpers/complaint-deadline.helper';
import { NEXT_STEP, canReopen } from './helpers/complaint-workflow.helper';
import { SUMMARY_INCLUDE, toCommunication, toSummary } from './helpers/complaint.mapper';
import { COMPLAINT_STATUSES } from '@growthplug-care/shared-types';

const OPEN = [...OPEN_COMPLAINT_STATUSES] as never[];

/** Logging, finding and changing complaints. The step-by-step workflow lives in ComplaintWorkflowService. */
@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListComplaintsDto): Promise<Paginated<ComplaintSummary>> {
    const now = new Date();
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, COMPLAINT_STATUSES, 'status'),
      ...dateRangeFilter(query, 'receivedAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.handlerId ? { handlerId: query.handlerId } : {}),
      ...(query.mine === 'true' ? { handlerId: user.id } : {}),
      ...(query.unacknowledged === 'true' ? { status: { in: OPEN }, acknowledgedAt: null } : {}),
      ...(query.reopened === 'true' ? { status: { in: OPEN }, reopenCount: { gt: 0 } } : {}),
      AND: [
        ...(query.deadlineState ? [deadlineWhere(query.deadlineState as 'OVERDUE' | 'DUE_SOON', now)] : []),
        searchFilter(query.search, ['reference', 'complainantName', 'residentName']),
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.complaint.findMany({ where, include: SUMMARY_INCLUDE, orderBy: [{ receivedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.complaint.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toSummary(row, now)), total, query) as unknown as Paginated<ComplaintSummary>;
  }

  async get(user: RequestUser, id: string): Promise<ComplaintDetail> {
    const row = await this.prisma.complaint.findFirst({
      where: { ...this.visibleTo(user), id },
      include: { ...SUMMARY_INCLUDE, communications: { orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }] } },
    });
    if (!row) throw new NotFoundException('Complaint not found.');
    const linked = await this.prisma.correctiveAction.findMany({ where: { organisationId: user.organisationId, sourceType: 'COMPLAINT', sourceId: id }, select: { id: true, reference: true, status: true }, orderBy: { createdAt: 'asc' } });
    const actions: LinkedActionView[] = linked.map((action) => ({ id: action.id, reference: action.reference, status: action.status }));
    const status = row.status as ComplaintStatus;
    const can = (key: Parameters<typeof hasPermission>[1]) => hasPermission(user.access, key, row.careHomeId);
    return {
      ...toSummary(row),
      complainantEmail: row.complainantEmail,
      complainantPhone: row.complainantPhone,
      relationshipToResident: row.relationshipToResident,
      residentName: row.residentName,
      description: row.description,
      desiredOutcome: row.desiredOutcome,
      investigationDetails: row.investigationDetails,
      resolution: row.resolution,
      closedAt: row.closedAt?.toISOString() ?? null,
      satisfactionRating: row.satisfactionRating,
      satisfactionComments: row.satisfactionComments,
      communications: row.communications.map(toCommunication),
      actions,
      permissions: {
        canEdit: status !== 'CLOSED' && can('complaint:edit'),
        canAssign: status !== 'CLOSED' && status !== 'RESOLVED' && can('complaint:assign'),
        canClose: can('complaint:close'),
        canReopen: canReopen(status) && (can('complaint:close') || can('complaint:edit')),
        canRecordSatisfaction: (status === 'RESOLVED' || status === 'CLOSED') && (row.handlerId === user.id || can('complaint:close')),
        nextStep: this.nextStepFor(user, row),
      },
    };
  }

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<ComplaintStats> {
    const base = { ...this.visibleTo(user), careHomeId: { in: homeIds } };
    const now = new Date();
    const [open, unacknowledged, overdue, dueSoon, reopened] = await Promise.all([
      this.prisma.complaint.count({ where: { ...base, status: { in: OPEN } } }),
      this.prisma.complaint.count({ where: { ...base, status: { in: OPEN }, acknowledgedAt: null } }),
      this.prisma.complaint.count({ where: { ...base, ...deadlineWhere('OVERDUE', now) } }),
      this.prisma.complaint.count({ where: { ...base, ...deadlineWhere('DUE_SOON', now) } }),
      this.prisma.complaint.count({ where: { ...base, status: { in: OPEN }, reopenCount: { gt: 0 } } }),
    ]);
    return { open, unacknowledged, overdue, dueSoon, reopened };
  }

  // ── logging and editing ───────────────────────────────────────────────────
  /** Anyone who may log complaints in the home can; they need view access to read it back. */
  async create(user: RequestUser, dto: CreateComplaintDto): Promise<ComplaintCreated> {
    this.access.assertHome(user, 'complaint:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true, homeManagerId: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const receivedAt = dto.receivedAt ? new Date(dto.receivedAt) : new Date();
    if (receivedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The date received cannot be in the future.');
    const reference = await this.references.next(user.organisationId, COMPLAINT_REFERENCE_PREFIX);
    const acknowledgedNow = dto.acknowledgedOnReceipt === true;
    const row = await this.prisma.complaint.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        category: dto.category,
        receivedAt,
        complainantName: dto.complainantName.trim(),
        complainantEmail: dto.complainantEmail?.trim() || null,
        complainantPhone: dto.complainantPhone?.trim() || null,
        relationshipToResident: dto.relationshipToResident?.trim() || null,
        residentName: dto.residentName?.trim() || null,
        description: dto.description.trim(),
        desiredOutcome: dto.desiredOutcome?.trim() || null,
        ...deadlinesFor(receivedAt),
        status: acknowledgedNow ? 'ACKNOWLEDGED' : 'RECEIVED',
        acknowledgedAt: acknowledgedNow ? new Date() : null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.prisma.complaintCommunication.create({
      data: {
        organisationId: user.organisationId,
        complaintId: row.id,
        direction: 'INBOUND',
        channel: 'Other',
        summary: acknowledgedNow ? 'Complaint received and acknowledged at the time.' : 'Complaint received.',
        occurredAt: receivedAt,
        recordedById: user.id,
        recordedByName: user.name,
      },
    });
    const assigners = await this.access.usersWithPermission(user.organisationId, 'complaint:assign', home.id);
    await this.notifications.notify(user.organisationId, [...assigners, ...(home.homeManagerId ? [home.homeManagerId] : [])].filter((id) => id !== user.id), {
      type: 'complaint.received',
      title: 'A new complaint needs attention',
      body: reference,
      link: `/complaints/detail/?id=${row.id}`,
    });
    await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, row.id, 'Complaint logged', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'complaint.created', entityType: COMPLAINT_ENTITY, entityId: row.id, careHomeId: home.id });
    return { id: row.id, reference };
  }

  async update(user: RequestUser, id: string, dto: UpdateComplaintDto): Promise<ComplaintDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'complaint:edit', row.careHomeId);
    if (row.status === 'CLOSED') throw new ConflictException('This complaint is closed. Reopen it to make changes.');
    await this.prisma.complaint.update({
      where: { id },
      data: {
        category: dto.category,
        complainantName: dto.complainantName?.trim(),
        complainantEmail: dto.complainantEmail?.trim(),
        complainantPhone: dto.complainantPhone?.trim(),
        relationshipToResident: dto.relationshipToResident?.trim(),
        residentName: dto.residentName?.trim(),
        description: dto.description?.trim(),
        desiredOutcome: dto.desiredOutcome?.trim(),
        investigationDetails: dto.investigationDetails?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'complaint.updated', entityType: COMPLAINT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, COMPLAINT_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, id, body);
    return this.activity.list(user.organisationId, COMPLAINT_ENTITY, id);
  }

  // ── shared with the workflow ──────────────────────────────────────────────
  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.complaint.findFirst({ where: { ...this.visibleTo(user), id }, include: SUMMARY_INCLUDE });
    if (!row) throw new NotFoundException('Complaint not found.');
    return row;
  }

  /** Complaints in the homes the user may view. */
  visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'complaint:view') };
  }

  /** The step this person could record next, taking each step's own permission into account. */
  private nextStepFor(user: RequestUser, row: { status: string; careHomeId: string; acknowledgedAt: Date | null }): ComplaintStatus | null {
    const next = NEXT_STEP[row.status as ComplaintStatus];
    if (!next) return null;
    const needed = next === 'CLOSED' ? 'complaint:close' : next === 'ASSIGNED' ? 'complaint:assign' : 'complaint:edit';
    return hasPermission(user.access, needed, row.careHomeId) ? next : null;
  }
}
