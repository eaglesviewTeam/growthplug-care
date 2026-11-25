import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type ComplaintDetail, type ComplaintStatus, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { COMPLAINT_ENTITY, REOPENED_RESPONSE_DAYS } from './constants/complaint.constants';
import { ComplaintsService } from './complaints.service';
import {
  AcknowledgeComplaintDto,
  AddCommunicationDto,
  AssignComplaintDto,
  CloseComplaintDto,
  ReopenComplaintDto,
  RespondComplaintDto,
  ResolveComplaintDto,
  SatisfactionDto,
  StartInvestigationDto,
} from './dto/complaint.dto';
import { addDays } from './helpers/complaint-deadline.helper';
import { canReopen, canTransition } from './helpers/complaint-workflow.helper';
import type { ComplaintRow } from './interfaces/complaint-row.interface';

const link = (id: string) => `/complaints/detail/?id=${id}`;

/** Moves a complaint through Received → Acknowledged → Assigned → Investigation → Response → Resolved → Closed. */
@Injectable()
export class ComplaintWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly complaints: ComplaintsService,
  ) {}

  async acknowledge(user: RequestUser, id: string, dto: AcknowledgeComplaintDto): Promise<ComplaintDetail> {
    const row = await this.requireStep(user, id, 'ACKNOWLEDGED', 'complaint:edit');
    const acknowledgedAt = dto.acknowledgedAt ? new Date(dto.acknowledgedAt) : new Date();
    if (acknowledgedAt.getTime() < row.receivedAt.getTime()) throw new BadRequestException('The acknowledgement cannot be before the complaint was received.');
    if (acknowledgedAt.getTime() > Date.now() + 60_000) throw new BadRequestException('The acknowledgement date cannot be in the future.');
    await this.move(user, row, 'ACKNOWLEDGED', { acknowledgedAt });
    await this.recordCommunication(user, id, { direction: 'OUTBOUND', channel: dto.channel ?? 'Other', summary: dto.summary?.trim() || 'Complaint acknowledged to the complainant.', occurredAt: acknowledgedAt.toISOString() });
    return this.complaints.get(user, id);
  }

  /** Assigns the handler. Once the work has started the same call simply hands it to someone else. */
  async assign(user: RequestUser, id: string, dto: AssignComplaintDto): Promise<ComplaintDetail> {
    const row = await this.complaints.requireRow(user, id);
    this.access.assertHome(user, 'complaint:assign', row.careHomeId);
    await this.assertHandlerCan(row, dto.handlerId);
    const status = row.status as ComplaintStatus;
    if (['RESOLVED', 'CLOSED'].includes(status)) throw new ConflictException('This complaint is finished. Reopen it to change the handler.');
    if (status === 'RECEIVED' && !row.acknowledgedAt) throw new ConflictException('Acknowledge the complaint before assigning it.');
    const firstAssignment = canTransition(status, 'ASSIGNED', !!row.acknowledgedAt);
    if (firstAssignment) await this.move(user, row, 'ASSIGNED', { handlerId: dto.handlerId });
    else await this.prisma.complaint.update({ where: { id }, data: { handlerId: dto.handlerId, updatedBy: CreatorHelper.resolve(user) } });
    await this.hand(user, row, dto.handlerId);
    if (!firstAssignment) await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, id, 'Handler changed', 'STATUS_CHANGE');
    return this.complaints.get(user, id);
  }

  async startInvestigation(user: RequestUser, id: string, dto: StartInvestigationDto): Promise<ComplaintDetail> {
    const row = await this.requireStep(user, id, 'INVESTIGATION', 'complaint:edit');
    await this.move(user, row, 'INVESTIGATION', { investigationDetails: dto.investigationDetails?.trim() || undefined });
    return this.complaints.get(user, id);
  }

  async respond(user: RequestUser, id: string, dto: RespondComplaintDto): Promise<ComplaintDetail> {
    const row = await this.requireStep(user, id, 'RESPONSE', 'complaint:edit');
    const investigationDetails = dto.investigationDetails?.trim() || row.investigationDetails;
    if (!investigationDetails || investigationDetails.length < 10) throw new BadRequestException('Record what the investigation found before sending the response.');
    const sentAt = dto.sentAt ? new Date(dto.sentAt) : new Date();
    if (sentAt.getTime() > Date.now() + 60_000) throw new BadRequestException('The date the response was sent cannot be in the future.');
    await this.move(user, row, 'RESPONSE', { investigationDetails, responseSentAt: sentAt });
    await this.recordCommunication(user, id, { direction: 'OUTBOUND', channel: dto.channel, summary: `Written response: ${dto.response.trim()}`, occurredAt: sentAt.toISOString() });
    return this.complaints.get(user, id);
  }

  async resolve(user: RequestUser, id: string, dto: ResolveComplaintDto): Promise<ComplaintDetail> {
    const row = await this.requireStep(user, id, 'RESOLVED', 'complaint:edit');
    await this.move(user, row, 'RESOLVED', { resolution: dto.resolution.trim(), outcome: dto.outcome as never });
    await this.tasks.completeForSource(COMPLAINT_ENTITY, id, 'COMPLAINT');
    return this.complaints.get(user, id);
  }

  async close(user: RequestUser, id: string, dto: CloseComplaintDto): Promise<ComplaintDetail> {
    const row = await this.requireStep(user, id, 'CLOSED', 'complaint:close');
    await this.move(user, row, 'CLOSED', { closedAt: new Date() }, dto.comments?.trim());
    return this.complaints.get(user, id);
  }

  /** A complaint that comes back goes to investigation again with a shorter response deadline. */
  async reopen(user: RequestUser, id: string, dto: ReopenComplaintDto): Promise<ComplaintDetail> {
    const row = await this.complaints.requireRow(user, id);
    if (!canReopen(row.status as ComplaintStatus)) throw new ConflictException('Only a resolved or closed complaint can be reopened.');
    if (!hasPermission(user.access, 'complaint:close', row.careHomeId) && !hasPermission(user.access, 'complaint:edit', row.careHomeId)) {
      throw new ForbiddenException('You do not have access to reopen this complaint.');
    }
    await this.prisma.complaint.update({
      where: { id },
      data: {
        status: 'INVESTIGATION',
        reopenCount: { increment: 1 },
        responseDeadline: addDays(new Date(), REOPENED_RESPONSE_DAYS),
        responseSentAt: null,
        resolution: null,
        outcome: null,
        closedAt: null,
        satisfactionRating: null,
        satisfactionComments: null,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, id, `Complaint reopened: ${dto.reason.trim()}${row.resolution ? ` (earlier resolution: ${row.resolution})` : ''}`, 'STATUS_CHANGE');
    if (row.handlerId) {
      await this.tasks.createRecord(user.organisationId, { type: 'COMPLAINT', title: `Complaint reopened: ${row.reference}`, description: row.reference, careHomeId: row.careHomeId, assigneeId: row.handlerId, dueDate: addDays(new Date(), REOPENED_RESPONSE_DAYS), sourceType: COMPLAINT_ENTITY, sourceId: id }, user);
      await this.notifications.notify(user.organisationId, [row.handlerId], { type: 'complaint.reopened', title: 'A complaint was reopened', body: row.reference, link: link(id) });
    }
    await this.auditLog.record(user, { action: 'complaint.reopened', entityType: COMPLAINT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.complaints.get(user, id);
  }

  /** Append only: an entry cannot be edited or deleted once it is recorded. */
  async addCommunication(user: RequestUser, id: string, dto: AddCommunicationDto): Promise<ComplaintDetail> {
    const row = await this.complaints.requireRow(user, id);
    this.access.assertHome(user, 'complaint:edit', row.careHomeId);
    if (row.status === 'CLOSED') throw new ConflictException('This complaint is closed. Reopen it to record more.');
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    if (occurredAt.getTime() > Date.now() + 60_000) throw new BadRequestException('The date of the contact cannot be in the future.');
    await this.recordCommunication(user, id, { ...dto, occurredAt: occurredAt.toISOString() });
    return this.complaints.get(user, id);
  }

  async recordSatisfaction(user: RequestUser, id: string, dto: SatisfactionDto): Promise<ComplaintDetail> {
    const row = await this.complaints.requireRow(user, id);
    if (!['RESOLVED', 'CLOSED'].includes(row.status)) throw new ConflictException('Feedback can be recorded once the complaint is resolved.');
    if (row.handlerId !== user.id && !hasPermission(user.access, 'complaint:close', row.careHomeId)) throw new ForbiddenException('Only the handler can record the complainant’s feedback.');
    await this.prisma.complaint.update({ where: { id }, data: { satisfactionRating: dto.rating, satisfactionComments: dto.comments?.trim() || null, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, id, `Satisfaction feedback recorded: ${dto.rating} out of 5`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'complaint.satisfaction', entityType: COMPLAINT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.complaints.get(user, id);
  }

  // ── internals ─────────────────────────────────────────────────────────────
  /** Loads the complaint and checks the step is next in order and the person may record it. */
  private async requireStep(user: RequestUser, id: string, step: ComplaintStatus, permission: 'complaint:edit' | 'complaint:close') {
    const row = await this.complaints.requireRow(user, id);
    this.access.assertHome(user, permission, row.careHomeId);
    if (!canTransition(row.status as ComplaintStatus, step, !!row.acknowledgedAt)) {
      throw new ConflictException(`This complaint is at "${row.status.toLowerCase()}", so it cannot move to "${step.toLowerCase()}" yet.`);
    }
    return row;
  }

  private async move(user: RequestUser, row: ComplaintRow, status: ComplaintStatus, data: Record<string, unknown>, note?: string) {
    await this.prisma.complaint.update({ where: { id: row.id }, data: { ...data, status: status as never, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, COMPLAINT_ENTITY, row.id, `Moved to ${status.toLowerCase()}${note ? `: ${note}` : ''}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: `complaint.${status.toLowerCase()}`, entityType: COMPLAINT_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
  }

  private async recordCommunication(user: RequestUser, complaintId: string, input: { direction: string; channel: string; summary: string; occurredAt: string }) {
    await this.prisma.complaintCommunication.create({
      data: { organisationId: user.organisationId, complaintId, direction: input.direction as never, channel: input.channel, summary: input.summary.trim(), occurredAt: new Date(input.occurredAt), recordedById: user.id, recordedByName: user.name },
    });
  }

  private async assertHandlerCan(row: ComplaintRow, handlerId: string) {
    const person = await this.prisma.user.count({ where: { id: handlerId, organisationId: row.organisationId, accountStatus: { not: 'DEACTIVATED' } } });
    if (!person) throw new BadRequestException('That person does not belong to this organisation.');
    const eligible = await this.access.usersWithPermission(row.organisationId, 'complaint:edit', row.careHomeId);
    if (!eligible.includes(handlerId)) throw new BadRequestException('That person is not able to handle complaints in this care home.');
  }

  /** Gives the work to the handler: moves any open task across and tells them, without naming the complainant. */
  private async hand(user: RequestUser, row: ComplaintRow, handlerId: string) {
    await this.prisma.task.updateMany({ where: { sourceType: COMPLAINT_ENTITY, sourceId: row.id, type: 'COMPLAINT', status: { in: ['OPEN', 'IN_PROGRESS'] } }, data: { status: 'CANCELLED' } });
    await this.tasks.createRecord(user.organisationId, { type: 'COMPLAINT', title: `Handle complaint ${row.reference}`, description: row.reference, careHomeId: row.careHomeId, assigneeId: handlerId, dueDate: row.responseDeadline, sourceType: COMPLAINT_ENTITY, sourceId: row.id }, user);
    await this.notifications.notify(user.organisationId, [handlerId], { type: 'complaint.assigned', title: 'A complaint was assigned to you', body: row.reference, link: link(row.id) });
  }
}
