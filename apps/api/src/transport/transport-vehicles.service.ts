import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import {
  VEHICLE_STATUSES,
  hasPermission,
  type Paginated,
  type RequestUser,
  type TransportBookingSummary,
  type VehicleDetail,
  type VehicleInspectionView,
  type VehicleSummary,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActionsService } from '../actions/actions.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination, PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ReferenceService } from '../reference/reference.service';
import { DAY_MS, DOCUMENT_DUE_SOON_DAYS, INSPECTION_INTERVAL_DAYS, VEHICLE_ENTITY, VEHICLE_REFERENCE_PREFIX } from './constants/transport.constants';
import { CreateVehicleDto, ListVehiclesDto, RecordInspectionDto, UpdateVehicleDto } from './dto/transport.dto';
import { TransportConflictService } from './transport-conflict.service';
import { TransportNamesService } from './transport-names.service';
import { BOOKING_INCLUDE, VEHICLE_INCLUDE, toBookingSummary, toInspection, toVehicleSummary, type LastInspection } from './helpers/transport.mapper';

const normaliseRegistration = (value: string) => value.toUpperCase().replace(/\s+/g, ' ').trim();
const dateOrUndefined = (value: string | undefined) => (value ? new Date(value) : undefined);

/** The vehicle register, its road-legal dates and its inspections. */
@Injectable()
export class TransportVehiclesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly activity: ActivityService,
    private readonly actions: ActionsService,
    private readonly names: TransportNamesService,
    private readonly conflicts: TransportConflictService,
  ) {}

  async list(user: RequestUser, query: ListVehiclesDto): Promise<Paginated<VehicleSummary>> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const soon = new Date(today.getTime() + (DOCUMENT_DUE_SOON_DAYS + 1) * DAY_MS);
    const inspectionCutoff = new Date(now.getTime() - INSPECTION_INTERVAL_DAYS * DAY_MS);
    const dates = ['motDue', 'taxDue', 'insuranceExpiry'] as const;
    const and: object[] = [searchFilter(query.search, ['registration', 'reference', 'make', 'modelName'])];
    if (query.roadworthiness === 'EXPIRED') and.push({ OR: dates.map((field) => ({ [field]: { lt: today } })) });
    if (query.roadworthiness === 'NOT_RECORDED') and.push({ OR: dates.map((field) => ({ [field]: null })) });
    if (query.roadworthiness === 'DUE_SOON') and.push({ OR: dates.map((field) => ({ [field]: { gte: today, lt: soon } })) });
    if (query.inspectionOverdue === 'true') and.push({ status: 'IN_SERVICE', inspections: { none: { inspectedAt: { gte: inspectionCutoff } } } });
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, VEHICLE_STATUSES, 'status'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      AND: and,
    };
    const [rows, total] = await Promise.all([
      this.prisma.vehicle.findMany({ where, include: VEHICLE_INCLUDE, orderBy: [{ status: 'asc' }, { registration: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.vehicle.count({ where }),
    ]);
    const last = await this.lastInspections(rows.map((row) => row.id));
    return Pagination.of(rows.map((row) => toVehicleSummary(row, last.get(row.id) ?? null, now)), total, query) as unknown as Paginated<VehicleSummary>;
  }

  async get(user: RequestUser, id: string): Promise<VehicleDetail> {
    const row = await this.requireRow(user, id);
    const now = new Date();
    const [inspections, bookings, last] = await Promise.all([
      this.prisma.vehicleInspection.findMany({ where: { vehicleId: id }, orderBy: { inspectedAt: 'desc' }, take: 10 }),
      this.prisma.transportBooking.findMany({
        where: { organisationId: user.organisationId, vehicleId: id, status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] }, departAt: { gte: new Date(now.getTime() - DAY_MS) } },
        include: BOOKING_INCLUDE,
        orderBy: { departAt: 'asc' },
        take: 10,
      }),
      this.lastInspections([id]),
    ]);
    const names = await this.names.namesFor([...inspections.map((inspection) => inspection.inspectorId), ...bookings.flatMap((booking) => [booking.requestedById, booking.driverId])]);
    const conflicts = await this.conflicts.forBookings(bookings);
    const upcoming: TransportBookingSummary[] = bookings.map((booking) => toBookingSummary(booking, names, conflicts.get(booking.id) ?? []));
    return {
      ...toVehicleSummary(row, last.get(id) ?? null, now),
      notes: row.notes,
      inspections: inspections.map((inspection) => toInspection(inspection, names)),
      upcomingBookings: upcoming,
      permissions: { canEdit: hasPermission(user.access, 'transport:edit', row.careHomeId), canInspect: hasPermission(user.access, 'transport:create', row.careHomeId) },
    };
  }

  async listInspections(user: RequestUser, id: string, query: PaginationOptionsDto): Promise<Paginated<VehicleInspectionView>> {
    await this.requireRow(user, id);
    const where = { vehicleId: id };
    const [rows, total] = await Promise.all([
      this.prisma.vehicleInspection.findMany({ where, orderBy: { inspectedAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.vehicleInspection.count({ where }),
    ]);
    const names = await this.names.namesFor(rows.map((row) => row.inspectorId));
    return Pagination.of(rows.map((row) => toInspection(row, names)), total, query) as unknown as Paginated<VehicleInspectionView>;
  }

  async create(user: RequestUser, dto: CreateVehicleDto): Promise<VehicleDetail> {
    this.access.assertHome(user, 'transport:edit', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const registration = normaliseRegistration(dto.registration);
    await this.assertRegistrationFree(user.organisationId, registration);
    const reference = await this.references.next(user.organisationId, VEHICLE_REFERENCE_PREFIX);
    const row = await this.prisma.vehicle.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        reference,
        registration,
        make: dto.make?.trim() || null,
        modelName: dto.modelName?.trim() || null,
        vehicleType: dto.vehicleType?.trim() || 'Minibus',
        seats: dto.seats,
        wheelchairSpaces: dto.wheelchairSpaces ?? 0,
        motDue: dateOrUndefined(dto.motDue),
        taxDue: dateOrUndefined(dto.taxDue),
        insuranceExpiry: dateOrUndefined(dto.insuranceExpiry),
        serviceDue: dateOrUndefined(dto.serviceDue),
        mileage: dto.mileage ?? null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'transport.vehicle.created', entityType: VEHICLE_ENTITY, entityId: row.id, careHomeId: home.id });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateVehicleDto): Promise<VehicleDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'transport:edit', row.careHomeId);
    const registration = dto.registration ? normaliseRegistration(dto.registration) : undefined;
    if (registration && registration !== row.registration) await this.assertRegistrationFree(user.organisationId, registration);
    await this.prisma.vehicle.update({
      where: { id },
      data: {
        registration,
        make: dto.make?.trim(),
        modelName: dto.modelName?.trim(),
        vehicleType: dto.vehicleType?.trim(),
        seats: dto.seats,
        wheelchairSpaces: dto.wheelchairSpaces,
        status: dto.status as never,
        motDue: dateOrUndefined(dto.motDue),
        taxDue: dateOrUndefined(dto.taxDue),
        insuranceExpiry: dateOrUndefined(dto.insuranceExpiry),
        serviceDue: dateOrUndefined(dto.serviceDue),
        mileage: dto.mileage,
        notes: dto.notes?.trim(),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    if (dto.status && dto.status !== row.status) await this.activity.add(user, user.organisationId, VEHICLE_ENTITY, id, `Status changed to ${dto.status.toLowerCase().replace('_', ' ')}`, 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'transport.vehicle.updated', entityType: VEHICLE_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  /** A failed inspection only takes the vehicle off the road when the person says so; a corrective action is offered, never forced. */
  async recordInspection(user: RequestUser, id: string, dto: RecordInspectionDto): Promise<VehicleDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'transport:create', row.careHomeId);
    if (!dto.results.length) throw new BadRequestException('Tick off at least one item on the checklist.');
    const inspectedAt = dto.inspectedAt ? new Date(dto.inspectedAt) : new Date();
    if (inspectedAt.getTime() > Date.now() + DAY_MS) throw new BadRequestException('The date of the inspection cannot be in the future.');
    const passed = dto.results.every((result) => result.ok);
    if (!passed && !dto.defects?.trim() && !dto.results.some((result) => !result.ok && result.note?.trim())) throw new BadRequestException('Describe what was wrong with the vehicle.');
    if (!passed && dto.takeOffRoad) this.access.assertHome(user, 'transport:edit', row.careHomeId);
    if (!passed && dto.raiseAction) this.access.assertHome(user, 'correctiveAction:create', row.careHomeId);
    const mileage = dto.mileage ?? null;
    if (mileage !== null && row.mileage !== null && mileage < row.mileage) throw new ConflictException('The mileage is lower than the last one recorded for this vehicle.');

    await this.prisma.$transaction([
      this.prisma.vehicleInspection.create({ data: { organisationId: user.organisationId, vehicleId: id, inspectedAt, inspectorId: user.id, results: dto.results as never, passed, defects: dto.defects?.trim() || null, mileage } }),
      this.prisma.vehicle.update({ where: { id }, data: { ...(mileage !== null ? { mileage } : {}), ...(!passed && dto.takeOffRoad ? { status: 'OFF_ROAD' } : {}), updatedBy: CreatorHelper.resolve(user) } }),
    ]);
    await this.activity.add(user, user.organisationId, VEHICLE_ENTITY, id, `${passed ? 'Inspection passed' : 'Inspection failed'}${!passed && dto.takeOffRoad ? '; vehicle taken off the road' : ''}`, 'STATUS_CHANGE');
    if (!passed && dto.raiseAction) {
      await this.actions.create(user, { careHomeId: row.careHomeId, title: `Put right: ${row.registration} failed inspection`.slice(0, 160), description: dto.defects?.trim() || 'The vehicle failed its inspection.', sourceType: 'MANUAL', priority: 'HIGH' });
    }
    await this.auditLog.record(user, { action: 'transport.vehicle.inspected', entityType: VEHICLE_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { passed } });
    return this.get(user, id);
  }

  visibleTo(user: RequestUser) {
    return { organisationId: user.organisationId, ...this.access.homeFilter(user, 'transport:view') };
  }

  private async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.vehicle.findFirst({ where: { ...this.visibleTo(user), id }, include: VEHICLE_INCLUDE });
    if (!row) throw new NotFoundException('Vehicle not found.');
    return row;
  }

  private async assertRegistrationFree(organisationId: string, registration: string) {
    const existing = await this.prisma.vehicle.count({ where: { organisationId, registration: { equals: registration, mode: 'insensitive' } } });
    if (existing) throw new ConflictException('A vehicle with that registration is already on the register.');
  }

  private async lastInspections(vehicleIds: string[]): Promise<Map<string, LastInspection>> {
    if (!vehicleIds.length) return new Map();
    const rows = await this.prisma.vehicleInspection.findMany({ where: { vehicleId: { in: vehicleIds } }, orderBy: { inspectedAt: 'desc' }, select: { vehicleId: true, inspectedAt: true, passed: true } });
    const latest = new Map<string, LastInspection>();
    for (const row of rows) if (!latest.has(row.vehicleId)) latest.set(row.vehicleId, { inspectedAt: row.inspectedAt, passed: row.passed });
    return latest;
  }
}
