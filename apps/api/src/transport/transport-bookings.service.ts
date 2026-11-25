import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  TRANSPORT_BOOKING_STATUSES,
  hasPermission,
  type DriverOptions,
  type Paginated,
  type PermissionKey,
  type RequestUser,
  type TransportBookingDetail,
  type TransportBookingSummary,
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
import { BOOKING_REFERENCE_PREFIX, OPEN_BOOKING_STATUSES, TRANSPORT_BOOKING_ENTITY } from './constants/transport.constants';
import { CancelBookingDto, CompleteBookingDto, ConfirmBookingDto, CreateBookingDto, ListBookingsDto, StartBookingDto, UpdateBookingDto } from './dto/transport.dto';
import { TransportConflictService } from './transport-conflict.service';
import { TransportNamesService } from './transport-names.service';
import { blockingConflicts } from './helpers/booking-conflicts.helper';
import { minimiseResidents } from './helpers/booking-residents.helper';
import { BOOKING_INCLUDE, toBookingSummary } from './helpers/transport.mapper';
import { daysUntil } from './helpers/vehicle-compliance.helper';

const link = (id: string) => `/transport/bookings/detail/?id=${id}`;

/** Requesting, confirming and running trips. A request holds nothing; confirming holds a vehicle and a driver. */
@Injectable()
export class TransportBookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
    private readonly names: TransportNamesService,
    private readonly conflicts: TransportConflictService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListBookingsDto): Promise<Paginated<TransportBookingSummary>> {
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, TRANSPORT_BOOKING_STATUSES, 'status'),
      ...dateRangeFilter(query, 'departAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.vehicleId ? { vehicleId: query.vehicleId } : {}),
      ...(query.open === 'true' ? { status: { in: [...OPEN_BOOKING_STATUSES] as never[] } } : {}),
      ...(query.mine === 'true' ? { OR: [{ requestedById: user.id }, { driverId: user.id }] } : {}),
      AND: [searchFilter(query.search, ['purpose', 'destination', 'reference'])],
    };
    const [rows, total] = await Promise.all([
      this.prisma.transportBooking.findMany({ where, include: BOOKING_INCLUDE, orderBy: [{ departAt: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.transportBooking.count({ where }),
    ]);
    const [names, conflicts] = await Promise.all([this.names.namesFor(rows.flatMap((row) => [row.requestedById, row.driverId])), this.conflicts.forBookings(rows)]);
    return Pagination.of(rows.map((row) => toBookingSummary(row, names, conflicts.get(row.id) ?? [])), total, query) as unknown as Paginated<TransportBookingSummary>;
  }

  async get(user: RequestUser, id: string): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    const [names, conflicts] = await Promise.all([this.names.namesFor([row.requestedById, row.driverId]), this.conflicts.forBookings([row])]);
    const canSeeResidents = hasPermission(user.access, 'resident:view', row.careHomeId);
    const residentIds = row.residentIds;
    const residentNames = canSeeResidents && residentIds.length ? await this.residentNames(user.organisationId, row.careHomeId, residentIds) : new Map<string, string>();
    const minimised = minimiseResidents(residentIds, canSeeResidents, residentNames);
    const can = (key: PermissionKey) => hasPermission(user.access, key, row.careHomeId);
    const requester = row.requestedById === user.id;
    const driver = row.driverId === user.id;
    return {
      ...toBookingSummary(row, names, conflicts.get(id) ?? []),
      notes: row.notes,
      mileageStart: row.mileageStart,
      mileageEnd: row.mileageEnd,
      residents: minimised.residents,
      permissions: {
        canEdit: (row.status === 'REQUESTED' || row.status === 'CONFIRMED') && (requester || can('transport:edit')),
        canConfirm: (row.status === 'REQUESTED' || row.status === 'CONFIRMED') && can('transport:assign'),
        canStart: row.status === 'CONFIRMED' && (driver || can('transport:edit')),
        canComplete: row.status === 'IN_PROGRESS' && (driver || can('transport:edit')),
        canCancel: (row.status === 'REQUESTED' || row.status === 'CONFIRMED') && (requester || can('transport:assign') || can('transport:edit')),
      },
    };
  }

  /** People who may be asked to drive: those with a driving licence on record that is valid today. */
  async drivers(user: RequestUser, careHomeId?: string): Promise<DriverOptions> {
    if (careHomeId) this.access.assertHome(user, 'transport:assign', careHomeId);
    const { licences, exist } = await this.conflicts.licences(user.organisationId);
    if (!exist) return { drivers: [], licenceRecordsExist: false };
    const now = new Date();
    const valid = licences.filter((licence) => !licence.expiresAt || daysUntil(licence.expiresAt, now) >= 0);
    const users = await this.prisma.user.findMany({ where: { organisationId: user.organisationId, accountStatus: 'ACTIVE', id: { in: valid.map((licence) => licence.userId) } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return {
      licenceRecordsExist: true,
      drivers: users.map((person) => ({ id: person.id, name: person.displayName, licenceExpiresAt: valid.find((licence) => licence.userId === person.id)?.expiresAt?.toISOString() ?? null })),
    };
  }

  // ── requesting and changing ───────────────────────────────────────────────
  async create(user: RequestUser, dto: CreateBookingDto): Promise<TransportBookingDetail> {
    this.access.assertHome(user, 'transport:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const departAt = new Date(dto.departAt);
    const returnAt = dto.returnAt ? new Date(dto.returnAt) : null;
    const wheelchairCount = dto.wheelchairCount ?? 0;
    this.assertTimes(departAt, returnAt, true);
    this.assertCounts(dto.passengerCount, wheelchairCount);
    const residentIds = await this.validateResidents(user, home.id, dto.residentIds ?? [], dto.passengerCount);
    if (dto.vehicleId) await this.assertVehicle(user, dto.vehicleId);
    const reference = await this.references.next(user.organisationId, BOOKING_REFERENCE_PREFIX);
    const row = await this.prisma.transportBooking.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        vehicleId: dto.vehicleId ?? null,
        requestedById: user.id,
        purpose: dto.purpose.trim(),
        destination: dto.destination.trim(),
        departAt,
        returnAt,
        passengerCount: dto.passengerCount,
        wheelchairCount,
        residentIds,
        status: 'REQUESTED',
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    const assigners = await this.access.usersWithPermission(user.organisationId, 'transport:assign', home.id);
    await this.notifications.notify(user.organisationId, assigners.filter((person) => person !== user.id), { type: 'transport.requested', title: 'A transport request needs confirming', body: reference, link: link(row.id) });
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, row.id, 'Transport requested', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.requested', entityType: TRANSPORT_BOOKING_ENTITY, entityId: row.id, careHomeId: home.id });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateBookingDto): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    if (row.requestedById !== user.id) this.access.assertHome(user, 'transport:edit', row.careHomeId);
    if (row.status !== 'REQUESTED' && row.status !== 'CONFIRMED') throw new ConflictException('This trip can no longer be changed.');
    const departAt = dto.departAt ? new Date(dto.departAt) : row.departAt;
    const returnAt = dto.returnAt ? new Date(dto.returnAt) : row.returnAt;
    const passengerCount = dto.passengerCount ?? row.passengerCount;
    const wheelchairCount = dto.wheelchairCount ?? row.wheelchairCount;
    this.assertTimes(departAt, returnAt, !!dto.departAt);
    this.assertCounts(passengerCount, wheelchairCount);
    const residentIds = dto.residentIds ? await this.validateResidents(user, row.careHomeId, dto.residentIds, passengerCount) : row.residentIds;
    if (!dto.residentIds && residentIds.length > passengerCount) throw new BadRequestException('There are more residents than passengers. Raise the passenger number or remove residents.');
    if (row.status === 'CONFIRMED') {
      const blocking = blockingConflicts(await this.conflicts.forProposal({ ...row, departAt, returnAt, passengerCount, wheelchairCount }, row.vehicleId, row.driverId));
      this.refuseIfBlocked(blocking);
    }
    await this.prisma.transportBooking.update({
      where: { id },
      data: { purpose: dto.purpose?.trim(), destination: dto.destination?.trim(), departAt, returnAt, passengerCount, wheelchairCount, residentIds, notes: dto.notes?.trim(), updatedBy: CreatorHelper.resolve(user) },
    });
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, 'Trip details changed', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.updated', entityType: TRANSPORT_BOOKING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  // ── workflow ──────────────────────────────────────────────────────────────
  /** Allocates the vehicle and driver. Anything that would make the trip unsafe or double-booked is refused. */
  async confirm(user: RequestUser, id: string, dto: ConfirmBookingDto): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'transport:assign', row.careHomeId);
    if (row.status !== 'REQUESTED' && row.status !== 'CONFIRMED') throw new ConflictException('Only a waiting or confirmed trip can be allocated.');
    await this.assertVehicle(user, dto.vehicleId);
    const driver = await this.prisma.user.findFirst({ where: { id: dto.driverId, organisationId: user.organisationId, accountStatus: 'ACTIVE' }, select: { id: true } });
    if (!driver) throw new BadRequestException('Choose an active member of staff as the driver.');
    this.refuseIfBlocked(blockingConflicts(await this.conflicts.forProposal(row, dto.vehicleId, dto.driverId)));
    await this.prisma.transportBooking.update({ where: { id }, data: { vehicleId: dto.vehicleId, driverId: dto.driverId, status: 'CONFIRMED', updatedBy: CreatorHelper.resolve(user) } });
    const previousDriver = row.driverId && row.driverId !== dto.driverId ? row.driverId : null;
    await this.notifications.notify(user.organisationId, [row.requestedById].filter((person) => person !== user.id), { type: 'transport.confirmed', title: 'Your transport request was confirmed', body: row.reference, link: link(id) });
    await this.notifications.notify(user.organisationId, [dto.driverId].filter((person) => person !== user.id && person !== row.requestedById), { type: 'transport.driver_assigned', title: 'You have been asked to drive a trip', body: row.reference, link: link(id) });
    if (previousDriver) await this.notifications.notify(user.organisationId, [previousDriver], { type: 'transport.driver_removed', title: 'You are no longer driving a trip', body: row.reference, link: link(id) });
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, 'Confirmed: vehicle and driver allocated', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.confirmed', entityType: TRANSPORT_BOOKING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async start(user: RequestUser, id: string, dto: StartBookingDto): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    this.assertDriverOrEditor(user, row);
    if (row.status !== 'CONFIRMED') throw new ConflictException('Only a confirmed trip can be started.');
    // The vehicle may have been taken off the road or lapsed since it was confirmed.
    const stopping = blockingConflicts(await this.conflicts.forBookings([row]).then((all) => all.get(id) ?? [])).filter((conflict) => conflict.code === 'VEHICLE_NOT_IN_SERVICE' || conflict.code === 'VEHICLE_DOCUMENT_EXPIRED');
    this.refuseIfBlocked(stopping);
    const vehicle = row.vehicleId ? await this.prisma.vehicle.findFirst({ where: { id: row.vehicleId }, select: { mileage: true } }) : null;
    if (dto.mileageStart !== undefined && vehicle?.mileage != null && dto.mileageStart < vehicle.mileage) throw new ConflictException('The starting mileage is lower than the last one recorded for this vehicle.');
    await this.prisma.transportBooking.update({ where: { id }, data: { status: 'IN_PROGRESS', mileageStart: dto.mileageStart ?? null, updatedBy: CreatorHelper.resolve(user) } });
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, 'Trip started', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.started', entityType: TRANSPORT_BOOKING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async complete(user: RequestUser, id: string, dto: CompleteBookingDto): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    this.assertDriverOrEditor(user, row);
    if (row.status !== 'IN_PROGRESS') throw new ConflictException('Only a trip on the road can be completed.');
    if (dto.mileageEnd !== undefined && row.mileageStart !== null && dto.mileageEnd < row.mileageStart) throw new BadRequestException('The finishing mileage cannot be lower than the starting mileage.');
    const note = dto.notes?.trim();
    await this.prisma.$transaction([
      this.prisma.transportBooking.update({
        where: { id },
        data: { status: 'COMPLETED', mileageEnd: dto.mileageEnd ?? null, returnAt: row.returnAt ?? new Date(), notes: note ? [row.notes, note].filter(Boolean).join('\n') : undefined, updatedBy: CreatorHelper.resolve(user) },
      }),
      ...(row.vehicleId && dto.mileageEnd !== undefined ? [this.prisma.vehicle.updateMany({ where: { id: row.vehicleId, OR: [{ mileage: null }, { mileage: { lt: dto.mileageEnd } }] }, data: { mileage: dto.mileageEnd } })] : []),
    ]);
    await this.tasks.completeForSource(TRANSPORT_BOOKING_ENTITY, id, 'TRANSPORT');
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, 'Trip completed', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.completed', entityType: TRANSPORT_BOOKING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async cancel(user: RequestUser, id: string, dto: CancelBookingDto): Promise<TransportBookingDetail> {
    const row = await this.requireRow(user, id);
    if (row.status !== 'REQUESTED' && row.status !== 'CONFIRMED') throw new ConflictException('This trip can no longer be cancelled.');
    const allowed = row.requestedById === user.id || hasPermission(user.access, 'transport:assign', row.careHomeId) || hasPermission(user.access, 'transport:edit', row.careHomeId);
    if (!allowed) throw new ForbiddenException('You cannot cancel this trip.');
    await this.prisma.transportBooking.update({ where: { id }, data: { status: 'CANCELLED', updatedBy: CreatorHelper.resolve(user) } });
    await this.tasks.completeForSource(TRANSPORT_BOOKING_ENTITY, id, 'TRANSPORT');
    await this.notifications.notify(user.organisationId, [row.requestedById, ...(row.driverId ? [row.driverId] : [])].filter((person) => person !== user.id), { type: 'transport.cancelled', title: 'A transport booking was cancelled', body: row.reference, link: link(id) });
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, `Cancelled: ${dto.reason.trim()}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.booking.cancelled', entityType: TRANSPORT_BOOKING_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async comments(user: RequestUser, id: string) {
    await this.requireRow(user, id);
    return this.activity.list(user.organisationId, TRANSPORT_BOOKING_ENTITY, id);
  }

  async addComment(user: RequestUser, id: string, body: string) {
    await this.requireRow(user, id);
    await this.activity.add(user, user.organisationId, TRANSPORT_BOOKING_ENTITY, id, body);
    return this.activity.list(user.organisationId, TRANSPORT_BOOKING_ENTITY, id);
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  visibleTo(user: RequestUser) {
    return { organisationId: user.organisationId, ...this.access.homeFilter(user, 'transport:view') };
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.transportBooking.findFirst({ where: { ...this.visibleTo(user), id }, include: BOOKING_INCLUDE });
    if (!row) throw new NotFoundException('Booking not found.');
    return row;
  }

  private assertTimes(departAt: Date, returnAt: Date | null, mustBeFuture: boolean) {
    if (Number.isNaN(departAt.getTime())) throw new BadRequestException('Enter a valid departure time.');
    if (mustBeFuture && departAt.getTime() < Date.now() - 5 * 60_000) throw new BadRequestException('The departure time cannot be in the past.');
    if (returnAt && returnAt <= departAt) throw new BadRequestException('The return time must be after the departure time.');
  }

  private assertCounts(passengerCount: number, wheelchairCount: number) {
    if (wheelchairCount > passengerCount) throw new BadRequestException('There cannot be more wheelchair users than passengers.');
  }

  private assertDriverOrEditor(user: RequestUser, row: { driverId: string | null; careHomeId: string }) {
    if (row.driverId !== user.id && !hasPermission(user.access, 'transport:edit', row.careHomeId)) throw new ForbiddenException('Only the driver or a transport manager can do this.');
  }

  private refuseIfBlocked(blocking: Array<{ message: string }>) {
    if (blocking.length) throw new ConflictException({ statusCode: 409, message: blocking.map((conflict) => conflict.message).join(' '), conflicts: blocking });
  }

  private async assertVehicle(user: RequestUser, vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({ where: scopeToOrganisation(user.organisationId, { id: vehicleId }), select: { careHomeId: true } });
    if (!vehicle) throw new BadRequestException('That vehicle does not exist.');
    this.access.assertHome(user, 'transport:view', vehicle.careHomeId);
  }

  /** Residents may only travel from the home they live in. Needs resident access, so names are never reachable without it. */
  private async validateResidents(user: RequestUser, careHomeId: string, residentIds: string[], passengerCount: number): Promise<string[]> {
    const ids = [...new Set(residentIds)];
    if (!ids.length) return [];
    this.access.assertHome(user, 'resident:view', careHomeId);
    if (ids.length > passengerCount) throw new BadRequestException('There are more residents than passengers. Raise the passenger number or remove residents.');
    const found = await this.prisma.resident.count({ where: { organisationId: user.organisationId, careHomeId, id: { in: ids }, status: 'ADMITTED' } });
    if (found !== ids.length) throw new BadRequestException('One of the residents is not currently living at this home.');
    return ids;
  }

  private async residentNames(organisationId: string, careHomeId: string, ids: string[]): Promise<Map<string, string>> {
    const rows = await this.prisma.resident.findMany({ where: { organisationId, careHomeId, id: { in: ids } }, select: { id: true, firstName: true, lastName: true } });
    return new Map(rows.map((resident) => [resident.id, `${resident.firstName} ${resident.lastName}`]));
  }
}
