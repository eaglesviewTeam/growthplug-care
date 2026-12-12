import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { RESIDENT_STATUS_LABELS, hasPermission, type RequestUser, type ResidentDetail, type ResidentStatus, type RoomStatus } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { RESIDENT_DETAIL_LINK, RESIDENT_ENTITY, RESIDENT_NOTIFICATION_TITLE, RESIDENT_PHOTO_CATEGORY } from './constants/resident.constants';
import { MoveRoomDto, TransitionDto } from './dto/resident.dto';
import { buildReadiness, checkReadinessOverride } from './helpers/resident-readiness.helper';
import { canMoveRoom, checkTransition, transitionKind, transitionPermission } from './helpers/resident-workflow.helper';
import { checkRoomForResident } from './helpers/room-status.helper';
import { ResidentHistoryService } from './resident-history.service';
import { ResidentRoomsService } from './resident-rooms.service';
import { ResidentsService } from './residents.service';

/**
 * The life of an admission: enquiry, assessment, a place offered, admitted, then leave, hospital, discharge or death.
 * Each change is checked on the server. Rooms are kept in step with who is in them.
 */
@Injectable()
export class ResidentAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
    private readonly residents: ResidentsService,
    private readonly rooms: ResidentRoomsService,
    private readonly history: ResidentHistoryService,
  ) {}

  async transition(user: RequestUser, id: string, dto: TransitionDto): Promise<ResidentDetail> {
    const row = await this.residents.requireRow(user, id);
    const from = row.status as ResidentStatus;
    const to = dto.status as ResidentStatus;
    this.access.assertHome(user, transitionPermission(from, to), row.careHomeId);
    const date = dto.date ? new Date(dto.date) : null;
    const reason = dto.reason?.trim() || null;
    const refusal = checkTransition(from, to, { reason, date, roomId: dto.roomId, hasRoom: !!row.roomId });
    if (refusal) throw new BadRequestException(refusal);

    const kind = transitionKind(from, to);
    const data: Record<string, unknown> = { status: to, updatedBy: CreatorHelper.resolve(user) };
    const roomsToSync = new Set<string>();
    const overrideUsed = false;

    if (row.roomId) roomsToSync.add(row.roomId);

    if (kind === 'ADVANCE' && to === 'OFFERED' && dto.roomId) {
      // Holding a room is assigning one.
      this.access.assertHome(user, 'resident:assign', row.careHomeId);
      await this.assertRoomFits(user, row, dto.roomId);
      data['roomId'] = dto.roomId;
      roomsToSync.add(dto.roomId);
    }

    if (kind === 'ADMIT') {
      const roomId = dto.roomId ?? row.roomId;
      if (!roomId) throw new BadRequestException('Choose a room before admitting.');
      await this.assertRoomFits(user, row, roomId);
      await this.checkReadiness(row);
      data['roomId'] = roomId;
      data['admissionDate'] = date;
      data['dischargeDate'] = null;
      data['dischargeReason'] = null;
      roomsToSync.add(roomId);
    }

    if (kind === 'DECLINE') {
      data['dischargeReason'] = reason;
      data['roomId'] = null;
    }

    if (kind === 'DISCHARGE' || kind === 'DECEASED') {
      data['dischargeDate'] = date;
      data['dischargeReason'] = reason;
      data['roomId'] = null;
    }

    await this.prisma.resident.update({ where: { id }, data });

    if (kind === 'ADMIT') {
      await this.prisma.residentRoomAllocation.create({ data: { organisationId: user.organisationId, residentId: id, roomId: data['roomId'] as string, fromDate: date as Date, reason: 'Admission' } });
    }
    if (kind === 'DISCHARGE' || kind === 'DECEASED') {
      await this.prisma.residentRoomAllocation.updateMany({ where: { residentId: id, toDate: null }, data: { toDate: date } });
    }
    for (const roomId of roomsToSync) await this.rooms.syncStatus(roomId);

    // The reason stays on the record, which is access-controlled; the history and notifications only say what changed.
    await this.activity.add(user, user.organisationId, RESIDENT_ENTITY, id, `Status changed to ${RESIDENT_STATUS_LABELS[to]}`, 'STATUS_CHANGE');
    await this.history.record(user, id, 'STATUS_CHANGED', `${RESIDENT_STATUS_LABELS[from]} to ${RESIDENT_STATUS_LABELS[to]}${overrideUsed ? ' (readiness checks overridden)' : ''}`);
    await this.auditLog.record(user, {
      action: 'resident.status_changed',
      entityType: RESIDENT_ENTITY,
      entityId: id,
      careHomeId: row.careHomeId,
      metadata: { reference: row.reference, from, to, ...(overrideUsed ? { readinessOverridden: true } : {}) },
    });
    await this.tellManagers(user, row, kind, overrideUsed);
    return this.residents.detail(user, id);
  }

  /** Moving to another room in the same home. The old allocation is closed and a new one opened. */
  async move(user: RequestUser, id: string, dto: MoveRoomDto): Promise<ResidentDetail> {
    const row = await this.residents.requireRow(user, id);
    this.access.assertHome(user, 'resident:assign', row.careHomeId);
    if (!canMoveRoom(row.status as ResidentStatus)) throw new BadRequestException('Only a resident who lives in the home can be moved.');
    if (row.roomId === dto.roomId) throw new BadRequestException('The resident is already in that room.');
    await this.assertRoomFits(user, row, dto.roomId);
    const now = new Date();
    await this.prisma.residentRoomAllocation.updateMany({ where: { residentId: id, toDate: null }, data: { toDate: now } });
    await this.prisma.residentRoomAllocation.create({ data: { organisationId: user.organisationId, residentId: id, roomId: dto.roomId, fromDate: now, reason: dto.reason.trim() } });
    await this.prisma.resident.update({ where: { id }, data: { roomId: dto.roomId, updatedBy: CreatorHelper.resolve(user) } });
    await this.rooms.syncStatus(row.roomId);
    await this.rooms.syncStatus(dto.roomId);
    await this.activity.add(user, user.organisationId, RESIDENT_ENTITY, id, 'Moved to another room', 'STATUS_CHANGE');
    await this.history.record(user, id, 'ROOM_MOVED');
    await this.auditLog.record(user, { action: 'resident.room_moved', entityType: RESIDENT_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { reference: row.reference } });
    return this.residents.detail(user, id);
  }

  /** The room must be in the resident's home, in service, and have a bed that is not held for someone else. */
  private async assertRoomFits(user: RequestUser, resident: { id: string; careHomeId: string }, roomId: string): Promise<void> {
    const room = await this.prisma.room.findFirst({ where: scopeToOrganisation(user.organisationId, { id: roomId }) });
    if (!room) throw new NotFoundException('Room not found.');
    const usage = await this.rooms.usage(roomId, resident.id);
    const refusal = checkRoomForResident({
      roomCareHomeId: room.careHomeId,
      residentCareHomeId: resident.careHomeId,
      status: room.status as RoomStatus,
      capacity: room.capacity,
      occupants: usage.occupants,
      reservedForOthers: usage.reservations,
    });
    if (refusal) throw new BadRequestException(refusal);
  }

  /** Blocks admission until every check is met. */
  private async checkReadiness(row: { id: string; organisationId: string; gpName: string | null; dolsInPlace: boolean; resuscitationStatus: string }): Promise<void> {
    const needsDocument = row.dolsInPlace || row.resuscitationStatus === 'DNACPR_IN_PLACE';
    const [preAdmission, capacity, nextOfKin, documents] = await Promise.all([
      this.prisma.residentAssessment.count({ where: { residentId: row.id, type: 'PRE_ADMISSION' as never } }),
      this.prisma.residentAssessment.count({ where: { residentId: row.id, type: 'MENTAL_CAPACITY' as never } }),
      this.prisma.residentContact.count({ where: { residentId: row.id, isNextOfKin: true } }),
      needsDocument ? this.prisma.evidence.count({ where: { organisationId: row.organisationId, deletedAt: null, linkedEntityType: 'Resident', linkedEntityId: row.id, NOT: { category: RESIDENT_PHOTO_CATEGORY } } }) : Promise.resolve(0),
    ]);
    const readiness = buildReadiness({ hasPreAdmissionAssessment: preAdmission > 0, hasNextOfKin: nextOfKin > 0, gpName: row.gpName, hasMentalCapacityAssessment: capacity > 0, needsSupportingDocument: needsDocument, hasSupportingDocument: documents > 0 });
    const problem = checkReadinessOverride(readiness);
    if (problem) throw new BadRequestException(problem);
  }

  private async tellManagers(user: RequestUser, row: { id: string; careHomeId: string; reference: string }, kind: string, overrideUsed: boolean): Promise<void> {
    if (!overrideUsed && kind !== 'DECEASED') return;
    const closers = await this.access.usersWithPermission(user.organisationId, 'resident:close', row.careHomeId);
    await this.notifications.notify(user.organisationId, closers.filter((personId) => personId !== user.id), {
      type: 'resident.status',
      title: RESIDENT_NOTIFICATION_TITLE,
      body: row.reference,
      link: `${RESIDENT_DETAIL_LINK}${row.id}`,
    });
  }
}
