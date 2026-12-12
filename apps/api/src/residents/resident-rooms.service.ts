import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  OCCUPYING_RESIDENT_STATUSES,
  ROOM_STATUSES,
  type OccupancyRow,
  type Paginated,
  type RequestUser,
  type ResidentStatus,
  type RoomStatus,
  type RoomHistoryView,
  type RoomView,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { CreateRoomDto, ListRoomsDto, UpdateRoomDto } from './dto/room.dto';
import { RESIDENT_PHOTO_CATEGORY } from './constants/resident.constants';
import { displayName } from './helpers/resident.mapper';
import { checkCanSetRoomStatus, deriveRoomStatus } from './helpers/room-status.helper';

const ROOM_ENTITY = 'Room';
const OFFERED: ResidentStatus = 'OFFERED';
const HOLDING_STATUSES: ResidentStatus[] = [...OCCUPYING_RESIDENT_STATUSES, OFFERED];

/**
 * Rooms and the occupancy board. Managing rooms needs resident:assign in that home (the same permission as
 * admitting and moving people), while reading them needs resident:view. A room's status follows from who lives in it,
 * except that taking a room out of service is a manual choice.
 */
@Injectable()
export class ResidentRoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListRoomsDto): Promise<Paginated<RoomView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...this.access.homeFilter(user, 'resident:view'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...enumFilter(query.roomStatus, ROOM_STATUSES, 'status'),
      ...searchFilter(query.search, ['name', 'floor']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.room.findMany({ where, include: { careHome: { select: { name: true } } }, orderBy: [{ careHomeId: 'asc' }, { name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.room.count({ where }),
    ]);
    return Pagination.of(await this.toViews(user.organisationId, rows), total, query) as unknown as Paginated<RoomView>;
  }

  async create(user: RequestUser, dto: CreateRoomDto): Promise<RoomView> {
    this.access.assertHome(user, 'resident:assign', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const name = dto.name.trim();
    await this.assertNameFree(dto.careHomeId, name);
    const row = await this.prisma.room.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        name,
        floor: dto.floor?.trim() || null,
        roomType: dto.roomType?.trim() || 'Single',
        capacity: dto.capacity ?? 1,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'room.created', entityType: ROOM_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.view(user, row.id);
  }

  /** Who has had the room and for how long, and every recorded change to it. */
  async history(user: RequestUser, id: string): Promise<RoomHistoryView> {
    const room = await this.requireRoom(user, id);
    this.access.assertHome(user, 'resident:view', room.careHomeId);
    const [allocations, audit] = await Promise.all([
      this.prisma.residentRoomAllocation.findMany({ where: { roomId: id, organisationId: user.organisationId as string }, orderBy: { fromDate: 'desc' }, take: 100 }),
      this.prisma.auditLog.findMany({ where: { organisationId: user.organisationId as string, entityType: ROOM_ENTITY, entityId: id }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const people = await this.prisma.resident.findMany({ where: { id: { in: [...new Set(allocations.map((row) => row.residentId))] } }, select: { id: true, firstName: true, lastName: true, preferredName: true } });
    const nameById = new Map(people.map((person) => [person.id, displayName(person)]));
    const now = Date.now();
    return {
      roomId: id,
      roomName: room.name,
      stays: allocations.map((row) => ({
        residentId: row.residentId, displayName: nameById.get(row.residentId) ?? 'Resident', from: row.fromDate.toISOString().slice(0, 10), to: row.toDate ? row.toDate.toISOString().slice(0, 10) : null,
        days: Math.max(0, Math.round(((row.toDate?.getTime() ?? now) - row.fromDate.getTime()) / 86_400_000)), reason: row.reason,
      })),
      changes: audit.map((row) => ({ action: row.action, byName: row.actorName ?? 'System', at: row.createdAt.toISOString() })),
    };
  }

  async update(user: RequestUser, id: string, dto: UpdateRoomDto): Promise<RoomView> {
    const room = await this.requireRoom(user, id);
    this.access.assertHome(user, 'resident:assign', room.careHomeId);
    const usage = await this.usage(room.id);
    if (dto.name && dto.name.trim() !== room.name) await this.assertNameFree(room.careHomeId, dto.name.trim());
    if (dto.capacity !== undefined && dto.capacity < usage.occupants + usage.reservations) throw new BadRequestException('There are more people in this room than that capacity allows.');
    if (dto.status) {
      const refusal = checkCanSetRoomStatus(dto.status as RoomStatus, usage);
      if (refusal) throw new BadRequestException(refusal);
    }
    await this.prisma.room.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        floor: dto.floor === undefined ? undefined : dto.floor.trim() || null,
        roomType: dto.roomType?.trim(),
        capacity: dto.capacity,
        notes: dto.notes === undefined ? undefined : dto.notes.trim() || null,
        status: dto.status as never,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    // Putting a room back in use hands its status back to the occupancy rules.
    await this.syncStatus(id);
    await this.auditLog.record(user, { action: 'room.updated', entityType: ROOM_ENTITY, entityId: id, careHomeId: room.careHomeId, metadata: { fields: Object.keys(dto) } });
    return this.view(user, id);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const room = await this.requireRoom(user, id);
    this.access.assertHome(user, 'resident:assign', room.careHomeId);
    const usage = await this.usage(room.id);
    if (usage.occupants > 0 || usage.reservations > 0) throw new ConflictException('Move the residents out of this room before removing it.');
    // The name is freed for reuse; past allocations keep pointing at the removed room.
    await this.prisma.room.update({ where: { id }, data: { name: `${room.name} (removed ${Date.now()})`, deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'room.removed', entityType: ROOM_ENTITY, entityId: id, careHomeId: room.careHomeId });
  }

  /** Beds, use and availability for every home the user may see (or the ones asked for). */
  async occupancy(user: RequestUser, careHomeId?: string): Promise<OccupancyRow[]> {
    const scope = this.access.scope(user, 'resident:view');
    const homes = await this.prisma.careHome.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId),
        operatingStatus: { not: 'CLOSED' },
        ...(scope.all ? {} : { id: { in: scope.homeIds } }),
        ...(careHomeId ? { id: careHomeId } : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return this.occupancyFor(user.organisationId, homes);
  }

  async occupancyFor(organisationId: string, homes: Array<{ id: string; name: string }>): Promise<OccupancyRow[]> {
    if (!homes.length) return [];
    const homeIds = homes.map((home) => home.id);
    const [rooms, residents] = await Promise.all([
      this.prisma.room.findMany({ where: { organisationId, careHomeId: { in: homeIds } }, select: { careHomeId: true, capacity: true, status: true } }),
      this.prisma.resident.findMany({ where: { organisationId, careHomeId: { in: homeIds }, roomId: { not: null }, status: { in: HOLDING_STATUSES as never[] } }, select: { careHomeId: true, status: true } }),
    ]);
    return homes.map((home) => {
      const homeRooms = rooms.filter((room) => room.careHomeId === home.id);
      const beds = homeRooms.filter((room) => room.status !== 'OUT_OF_SERVICE').reduce((total, room) => total + room.capacity, 0);
      const outOfService = homeRooms.filter((room) => room.status === 'OUT_OF_SERVICE').reduce((total, room) => total + room.capacity, 0);
      const homeResidents = residents.filter((resident) => resident.careHomeId === home.id);
      const occupied = homeResidents.filter((resident) => resident.status !== OFFERED).length;
      const reserved = homeResidents.length - occupied;
      return {
        careHomeId: home.id,
        careHomeName: home.name,
        beds,
        occupied,
        reserved,
        available: Math.max(0, beds - occupied - reserved),
        outOfService,
        occupancyPercent: beds ? Math.round((occupied / beds) * 100) : 0,
      };
    });
  }

  /** Brings the room's stored status in line with who lives in it. A room out of service is left alone. */
  async syncStatus(roomId: string | null | undefined): Promise<void> {
    if (!roomId) return;
    const room = await this.prisma.room.findFirst({ where: { id: roomId } });
    if (!room || room.status === 'OUT_OF_SERVICE') return;
    const usage = await this.usage(roomId);
    const next = deriveRoomStatus({ status: room.status as RoomStatus, capacity: room.capacity, ...usage });
    if (next !== room.status) await this.prisma.room.update({ where: { id: roomId }, data: { status: next as never } });
  }

  /** Residents living in the room, and those it is being held for. */
  async usage(roomId: string, excludeResidentId?: string): Promise<{ occupants: number; reservations: number }> {
    const exclude = excludeResidentId ? { id: { not: excludeResidentId } } : {};
    const [occupants, reservations] = await Promise.all([
      this.prisma.resident.count({ where: { roomId, status: { in: OCCUPYING_RESIDENT_STATUSES as never[] }, ...exclude } }),
      this.prisma.resident.count({ where: { roomId, status: OFFERED as never, ...exclude } }),
    ]);
    return { occupants, reservations };
  }

  async requireRoom(user: RequestUser, id: string) {
    const room = await this.prisma.room.findFirst({ where: { ...scopeToOrganisation(user.organisationId, { id }), ...this.access.homeFilter(user, 'resident:view') } });
    if (!room) throw new NotFoundException('Room not found.');
    return room;
  }

  private async view(user: RequestUser, id: string): Promise<RoomView> {
    const row = await this.prisma.room.findFirst({ where: scopeToOrganisation(user.organisationId, { id }), include: { careHome: { select: { name: true } } } });
    if (!row) throw new NotFoundException('Room not found.');
    return (await this.toViews(user.organisationId, [row]))[0];
  }

  private async assertNameFree(careHomeId: string, name: string): Promise<void> {
    const clash = await this.prisma.room.findFirst({ where: { careHomeId, name: { equals: name, mode: 'insensitive' } }, select: { id: true } });
    if (clash) throw new ConflictException('A room with that name already exists in this home.');
  }

  private async toViews(organisationId: string, rows: Array<{ id: string; careHomeId: string; name: string; floor: string | null; roomType: string; capacity: number; status: string; notes: string | null; careHome: { name: string } }>): Promise<RoomView[]> {
    if (!rows.length) return [];
    const residents = await this.prisma.resident.findMany({
      where: { organisationId, roomId: { in: rows.map((row) => row.id) }, status: { in: HOLDING_STATUSES as never[] } },
      select: { id: true, roomId: true, status: true, firstName: true, lastName: true, preferredName: true },
    });
    const photoRows = residents.length ? await this.prisma.evidence.findMany({
      where: { organisationId, deletedAt: null, linkedEntityType: 'Resident', linkedEntityId: { in: residents.map((resident) => resident.id) }, category: RESIDENT_PHOTO_CATEGORY, mimeType: { startsWith: 'image/' } },
      select: { id: true, linkedEntityId: true },
      orderBy: { createdAt: 'asc' },
    }) : [];
    const photos = new Map(photoRows.map((photo) => [photo.linkedEntityId as string, photo.id]));
    return rows.map((row) => {
      const here = residents.filter((resident) => resident.roomId === row.id).map((resident) => ({ residentId: resident.id, displayName: displayName(resident), status: resident.status as ResidentStatus, photoEvidenceId: photos.get(resident.id) ?? null }));
      return {
        id: row.id,
        careHomeId: row.careHomeId,
        careHomeName: row.careHome.name,
        name: row.name,
        floor: row.floor,
        roomType: row.roomType,
        capacity: row.capacity,
        status: row.status as RoomStatus,
        notes: row.notes,
        occupants: here.filter((resident) => resident.status !== OFFERED),
        reservedFor: here.filter((resident) => resident.status === OFFERED),
      };
    });
  }
}
