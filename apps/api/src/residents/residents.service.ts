import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  CLOSED_RESIDENT_STATUSES,
  OCCUPYING_RESIDENT_STATUSES,
  PENDING_RESIDENT_STATUSES,
  RESIDENT_STATUSES,
  hasPermission,
  type ActivityView,
  type Paginated,
  type RequestUser,
  type ResidentAccessEntryView,
  type ResidentCreated,
  type ResidentDetail,
  type ResidentStats,
  type ResidentStatus,
  type ResidentSummary,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, enumFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import {
  ALLOCATION_HISTORY_LIMIT,
  DAY_MS,
  DOLS_WARNING_DAYS,
  MAX_SEARCH_LENGTH,
  RESIDENT_DETAIL_LINK,
  RESIDENT_ENTITY,
  RESIDENT_NOTIFICATION_TITLE,
  RESIDENT_REFERENCE_PREFIX,
} from './constants/resident.constants';
import { CreateResidentDto, ListResidentsDto, ResidentAccessHistoryQueryDto, UpdateResidentDto } from './dto/resident.dto';
import { formatNhsNumber, maskNhsNumber, normaliseNhsNumber } from './helpers/nhs-number.helper';
import { buildReadiness } from './helpers/resident-readiness.helper';
import { nextStatuses, transitionPermission } from './helpers/resident-workflow.helper';
import { SUMMARY_INCLUDE, toSummary } from './helpers/resident.mapper';
import { RESIDENT_PHOTO_CATEGORY } from './constants/resident.constants';
import { ResidentHistoryService } from './resident-history.service';
import { ResidentRoomsService } from './resident-rooms.service';
import { ResidentSecretService } from './resident-secret.service';

const startOfToday = () => new Date(new Date().setUTCHours(0, 0, 0, 0));

/**
 * Resident profiles. Reading needs resident:view in the resident's home, and a resident the viewer cannot see is
 * reported as missing. Opening a record and every change is written to the resident's access history. Audit entries,
 * notifications and tasks carry only the reference, never a name or anything about the person's health.
 */
@Injectable()
export class ResidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
    private readonly history: ResidentHistoryService,
    private readonly rooms: ResidentRoomsService,
    private readonly secrets: ResidentSecretService,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────
  async list(user: RequestUser, query: ListResidentsDto): Promise<Paginated<ResidentSummary>> {
    const today = startOfToday();
    const where = {
      ...this.visibleTo(user),
      ...enumFilter(query.status, RESIDENT_STATUSES, 'status'),
      ...this.groupFilter(query.group),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.roomId ? { roomId: query.roomId } : {}),
      ...(query.keyWorkerId ? { keyWorkerId: query.keyWorkerId } : {}),
      ...(query.mine === 'true' ? { keyWorkerId: user.id } : {}),
      ...(query.dolsExpiring === 'true'
        ? { status: { in: OCCUPYING_RESIDENT_STATUSES as never[] }, dolsInPlace: true, dolsExpiry: { lte: new Date(today.getTime() + DOLS_WARNING_DAYS * DAY_MS) } }
        : {}),
      ...dateRangeFilter(query, 'admissionDate'),
      ...this.nameSearch(query.search),
    };
    const [rows, total] = await Promise.all([
      this.prisma.resident.findMany({ where, include: SUMMARY_INCLUDE, orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.resident.count({ where }),
    ]);
    const names = await this.userNames(rows.map((row) => row.keyWorkerId));
    const photos = await this.photoIds(user, rows.map((row) => row.id));
    return Pagination.of(rows.map((row) => toSummary(row, names, photos)), total, query) as unknown as Paginated<ResidentSummary>;
  }

  /** The newest photo filed against each resident, so lists and profiles can show a face rather than initials. */
  private async photoIds(user: RequestUser, residentIds: string[]): Promise<Map<string, string>> {
    if (!residentIds.length) return new Map();
    const rows = await this.prisma.evidence.findMany({
      where: { organisationId: user.organisationId as string, deletedAt: null, linkedEntityType: 'Resident', linkedEntityId: { in: residentIds }, category: RESIDENT_PHOTO_CATEGORY, mimeType: { startsWith: 'image/' } },
      select: { id: true, linkedEntityId: true },
      orderBy: { createdAt: 'asc' },
    });
    return new Map(rows.map((row) => [row.linkedEntityId as string, row.id]));
  }

  /** Opening a record is itself recorded. */
  async get(user: RequestUser, id: string): Promise<ResidentDetail> {
    const detail = await this.detail(user, id);
    await this.history.record(user, id, 'VIEWED');
    return detail;
  }

  async detail(user: RequestUser, id: string): Promise<ResidentDetail> {
    const row = await this.prisma.resident.findFirst({
      where: { ...this.visibleTo(user), id },
      include: { ...SUMMARY_INCLUDE, contacts: { orderBy: [{ isNextOfKin: 'desc' }, { name: 'asc' }] } },
    });
    if (!row) throw new NotFoundException('Resident not found.');
    const [names, allocations, preAdmission, capacity, photos, documents] = await Promise.all([
      this.userNames([row.keyWorkerId]),
      this.prisma.residentRoomAllocation.findMany({ where: { residentId: id }, orderBy: { fromDate: 'desc' }, take: ALLOCATION_HISTORY_LIMIT }),
      this.prisma.residentAssessment.count({ where: { residentId: id, type: 'PRE_ADMISSION' as never } }),
      this.prisma.residentAssessment.count({ where: { residentId: id, type: 'MENTAL_CAPACITY' as never } }),
      this.photoIds(user, [id]),
      this.prisma.evidence.count({ where: { organisationId: user.organisationId as string, deletedAt: null, linkedEntityType: 'Resident', linkedEntityId: id, NOT: { category: RESIDENT_PHOTO_CATEGORY } } }),
    ]);
    const roomNames = await this.roomNames(allocations.map((allocation) => allocation.roomId));
    const canEdit = hasPermission(user.access, 'resident:edit', row.careHomeId);
    const digits = this.secrets.decrypt(row.nhsNumberEncrypted);
    const status = row.status as ResidentStatus;
    return {
      ...toSummary(row, names, photos),
      gender: row.gender,
      nhsNumber: canEdit && digits ? formatNhsNumber(digits) : null,
      nhsNumberMasked: maskNhsNumber(digits),
      enquiryDate: row.enquiryDate?.toISOString() ?? null,
      dischargeDate: row.dischargeDate?.toISOString() ?? null,
      dischargeReason: row.dischargeReason,
      fundingType: row.fundingType,
      previousAddress: row.previousAddress,
      gpName: row.gpName,
      gpPractice: row.gpPractice,
      gpPhone: row.gpPhone,
      allergies: row.allergies,
      medicalConditions: row.medicalConditions,
      mobility: row.mobility,
      communicationNeeds: row.communicationNeeds,
      religion: row.religion,
      culturalNeeds: row.culturalNeeds,
      lackOfCapacity: row.lackOfCapacity,
      notes: row.notes,
      contacts: row.contacts.map((contact) => ({
        id: contact.id,
        name: contact.name,
        relationship: contact.relationship,
        phone: contact.phone,
        email: contact.email,
        isNextOfKin: contact.isNextOfKin,
        isEmergencyContact: contact.isEmergencyContact,
        hasLastingPowerOfAttorney: contact.hasLastingPowerOfAttorney,
        powerOfAttorneyType: contact.powerOfAttorneyType,
        notes: contact.notes,
      })),
      allocations: allocations.map((allocation) => ({
        id: allocation.id,
        roomId: allocation.roomId,
        roomName: roomNames.get(allocation.roomId) ?? 'Removed room',
        fromDate: allocation.fromDate.toISOString(),
        toDate: allocation.toDate?.toISOString() ?? null,
        reason: allocation.reason,
      })),
      readiness: buildReadiness({
        hasPreAdmissionAssessment: preAdmission > 0,
        hasNextOfKin: row.contacts.some((contact) => contact.isNextOfKin),
        gpName: row.gpName,
        hasMentalCapacityAssessment: capacity > 0,
        needsSupportingDocument: row.dolsInPlace || row.resuscitationStatus === 'DNACPR_IN_PLACE',
        hasSupportingDocument: documents > 0,
      }),
      allowedTransitions: nextStatuses(status).filter((next) => hasPermission(user.access, transitionPermission(status, next), row.careHomeId)),
      permissions: {
        canEdit,
        canAssign: hasPermission(user.access, 'resident:assign', row.careHomeId),
        canClose: hasPermission(user.access, 'resident:close', row.careHomeId),
        canSeeAccessHistory: this.canSeeHistory(user, row.careHomeId),
      },
    };
  }

  /** Counts for dashboards, across the homes asked for that the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<ResidentStats> {
    const scope = this.access.scope(user, 'resident:view');
    const allowed = scope.all ? homeIds : homeIds.filter((homeId) => scope.homeIds.includes(homeId));
    if (!allowed.length) return { admitted: 0, enquiries: 0, occupancyPercent: 0, availableBeds: 0, dolsExpiringSoon: 0, capacityTotal: 0 };
    const today = startOfToday();
    const base = { organisationId: user.organisationId, careHomeId: { in: allowed } };
    const homes = await this.prisma.careHome.findMany({ where: { organisationId: user.organisationId, id: { in: allowed } }, select: { id: true, name: true } });
    const [admitted, enquiries, dolsExpiringSoon, occupancy] = await Promise.all([
      this.prisma.resident.count({ where: { ...base, status: { in: OCCUPYING_RESIDENT_STATUSES as never[] } } }),
      this.prisma.resident.count({ where: { ...base, status: { in: PENDING_RESIDENT_STATUSES as never[] } } }),
      this.prisma.resident.count({ where: { ...base, status: { in: OCCUPYING_RESIDENT_STATUSES as never[] }, dolsInPlace: true, dolsExpiry: { lte: new Date(today.getTime() + DOLS_WARNING_DAYS * DAY_MS) } } }),
      this.rooms.occupancyFor(user.organisationId, homes),
    ]);
    const capacityTotal = occupancy.reduce((total, row) => total + row.beds, 0);
    const occupied = occupancy.reduce((total, row) => total + row.occupied, 0);
    return {
      admitted,
      enquiries,
      occupancyPercent: capacityTotal ? Math.round((occupied / capacityTotal) * 100) : 0,
      availableBeds: occupancy.reduce((total, row) => total + row.available, 0),
      dolsExpiringSoon,
      capacityTotal,
    };
  }

  /** The same counts across every home the user may see. */
  statsForUser(user: RequestUser, careHomeId?: string): Promise<ResidentStats> {
    const scope = this.access.scope(user, 'resident:view');
    const homeIds = careHomeId ? [careHomeId] : scope.all ? user.access.allHomeIds : scope.homeIds;
    return this.stats(user, homeIds);
  }

  async accessHistory(user: RequestUser, id: string, query: ResidentAccessHistoryQueryDto): Promise<Paginated<ResidentAccessEntryView>> {
    const row = await this.requireRow(user, id);
    if (!this.canSeeHistory(user, row.careHomeId)) throw new NotFoundException('Resident not found.');
    return this.history.accessHistory(user.organisationId, id, query);
  }

  /** Status history only. People write about a resident in the record entries, which are access-controlled. */
  async activityFor(user: RequestUser, id: string): Promise<ActivityView[]> {
    await this.requireRow(user, id);
    await this.history.record(user, id, 'ACTIVITY_VIEWED');
    return this.activity.list(user.organisationId, RESIDENT_ENTITY, id);
  }

  // ── writing ───────────────────────────────────────────────────────────────
  /** Recording an enquiry. The creator gets the reference back; they read the record only if they hold resident:view. */
  async create(user: RequestUser, dto: CreateResidentDto): Promise<ResidentCreated> {
    this.access.assertHome(user, 'resident:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    if (dto.keyWorkerId) await this.assertKeyWorker(user.organisationId, dto.keyWorkerId);
    const digits = this.checkedNhsNumber(dto.nhsNumber);
    const reference = await this.references.next(user.organisationId, RESIDENT_REFERENCE_PREFIX);
    const row = await this.prisma.resident.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: dto.careHomeId,
        reference,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        preferredName: dto.preferredName?.trim() || null,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        gender: dto.gender?.trim() || null,
        nhsNumberEncrypted: digits ? this.secrets.encrypt(digits) : null,
        status: 'ENQUIRY',
        enquiryDate: dto.enquiryDate ? new Date(dto.enquiryDate) : new Date(),
        fundingType: dto.fundingType?.trim() || null,
        previousAddress: dto.previousAddress?.trim() || null,
        gpName: dto.gpName?.trim() || null,
        gpPractice: dto.gpPractice?.trim() || null,
        gpPhone: dto.gpPhone?.trim() || null,
        allergies: this.cleanList(dto.allergies),
        medicalConditions: dto.medicalConditions?.trim() || null,
        mobility: dto.mobility?.trim() || null,
        communicationNeeds: dto.communicationNeeds?.trim() || null,
        religion: dto.religion?.trim() || null,
        culturalNeeds: dto.culturalNeeds?.trim() || null,
        lackOfCapacity: dto.lackOfCapacity ?? false,
        dolsInPlace: dto.dolsInPlace ?? false,
        dolsExpiry: dto.dolsExpiry ? new Date(dto.dolsExpiry) : null,
        resuscitationStatus: (dto.resuscitationStatus ?? 'NOT_RECORDED') as never,
        keyWorkerId: dto.keyWorkerId ?? null,
        notes: dto.notes?.trim() || null,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.history.record(user, row.id, 'CREATED');
    await this.activity.add(user, user.organisationId, RESIDENT_ENTITY, row.id, 'Enquiry recorded', 'STATUS_CHANGE');
    await this.auditLog.record(user, { action: 'resident.created', entityType: RESIDENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId, metadata: { reference } });
    const assigners = await this.access.usersWithPermission(user.organisationId, 'resident:assign', row.careHomeId);
    await this.notifications.notify(user.organisationId, assigners.filter((id) => id !== user.id), {
      type: 'resident.enquiry',
      title: RESIDENT_NOTIFICATION_TITLE,
      body: reference,
      link: `${RESIDENT_DETAIL_LINK}${row.id}`,
    });
    return { id: row.id, reference };
  }

  async update(user: RequestUser, id: string, dto: UpdateResidentDto): Promise<ResidentDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'resident:edit', row.careHomeId);
    if (dto.keyWorkerId) await this.assertKeyWorker(user.organisationId, dto.keyWorkerId);
    const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null);
    const nhsNumberEncrypted = dto.nhsNumber === undefined ? undefined : this.encryptedOrNull(this.checkedNhsNumber(dto.nhsNumber));
    await this.prisma.resident.update({
      where: { id },
      data: {
        firstName: dto.firstName?.trim(),
        lastName: dto.lastName?.trim(),
        preferredName: text(dto.preferredName),
        dateOfBirth: dto.dateOfBirth === undefined ? undefined : dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        gender: text(dto.gender),
        nhsNumberEncrypted,
        fundingType: text(dto.fundingType),
        previousAddress: text(dto.previousAddress),
        gpName: text(dto.gpName),
        gpPractice: text(dto.gpPractice),
        gpPhone: text(dto.gpPhone),
        allergies: dto.allergies === undefined ? undefined : this.cleanList(dto.allergies),
        medicalConditions: text(dto.medicalConditions),
        mobility: text(dto.mobility),
        communicationNeeds: text(dto.communicationNeeds),
        religion: text(dto.religion),
        culturalNeeds: text(dto.culturalNeeds),
        lackOfCapacity: dto.lackOfCapacity,
        dolsInPlace: dto.dolsInPlace,
        dolsExpiry: dto.dolsExpiry === undefined ? undefined : dto.dolsExpiry ? new Date(dto.dolsExpiry) : null,
        resuscitationStatus: dto.resuscitationStatus as never,
        keyWorkerId: dto.keyWorkerId,
        notes: text(dto.notes),
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    // Field names only: values (and so health detail) never reach the history or the audit log.
    const fields = Object.keys(dto).filter((key) => (dto as Record<string, unknown>)[key] !== undefined);
    await this.history.record(user, id, 'UPDATED', `Changed: ${fields.join(', ')}`);
    await this.auditLog.record(user, { action: 'resident.updated', entityType: RESIDENT_ENTITY, entityId: id, careHomeId: row.careHomeId, metadata: { reference: row.reference, fields } });
    if (dto.keyWorkerId && dto.keyWorkerId !== row.keyWorkerId && dto.keyWorkerId !== user.id) {
      await this.notifications.notify(user.organisationId, [dto.keyWorkerId], { type: 'resident.key_worker', title: RESIDENT_NOTIFICATION_TITLE, body: row.reference, link: `${RESIDENT_DETAIL_LINK}${id}` });
    }
    return this.detail(user, id);
  }

  // ── shared with the admission and records services ───────────────────────
  /** The row, only when the user may view residents in its home; otherwise reported as missing. */
  async requireRow(user: RequestUser, id: string) {
    const row = await this.prisma.resident.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Resident not found.');
    return row;
  }

  canSeeHistory(user: RequestUser, careHomeId: string): boolean {
    return hasPermission(user.access, 'resident:configure', careHomeId) || hasPermission(user.access, 'resident:assign', careHomeId);
  }

  async userNames(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (!wanted.length) return new Map();
    const rows = await this.prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, displayName: true } });
    return new Map(rows.map((row) => [row.id, row.displayName]));
  }

  private visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'resident:view') };
  }

  private groupFilter(group: string | undefined) {
    if (group === 'current') return { status: { in: OCCUPYING_RESIDENT_STATUSES as never[] } };
    if (group === 'pending') return { status: { in: PENDING_RESIDENT_STATUSES as never[] } };
    if (group === 'closed') return { status: { in: CLOSED_RESIDENT_STATUSES as never[] } };
    return {};
  }

  /** "Margaret Ell" finds Margaret Ellis: each word must match the first, last or preferred name or the reference. */
  private nameSearch(search: string | undefined) {
    const terms = (search ?? '').trim().slice(0, MAX_SEARCH_LENGTH).split(/\s+/).filter(Boolean).slice(0, 3);
    if (!terms.length) return {};
    return {
      AND: terms.map((term) => ({
        OR: ['reference', 'firstName', 'lastName', 'preferredName'].map((field) => ({ [field]: { contains: term, mode: 'insensitive' as const } })),
      })),
    };
  }

  private async assertKeyWorker(organisationId: string, userId: string): Promise<void> {
    const person = await this.prisma.user.findFirst({ where: { id: userId, organisationId, accountStatus: 'ACTIVE' }, select: { id: true } });
    if (!person) throw new BadRequestException('Choose an active member of staff as key worker.');
  }

  private checkedNhsNumber(input: string | undefined): string | null {
    if (!input?.trim()) return null;
    const digits = normaliseNhsNumber(input);
    // Any ten digits are accepted: the modulus 11 check turned away real numbers typed with a slip and test numbers.
    if (!digits) throw new BadRequestException('An NHS number has ten digits.');
    return digits;
  }

  private encryptedOrNull(digits: string | null): string | null {
    return digits ? this.secrets.encrypt(digits) : null;
  }

  private cleanList(values: string[] | undefined): string[] {
    return [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
  }

  private async roomNames(ids: string[]): Promise<Map<string, string>> {
    const wanted = [...new Set(ids)];
    if (!wanted.length) return new Map();
    const rows: Array<{ id: string; name: string }> = await this.prisma.room.findManyIncludingDeleted({ where: { id: { in: wanted } }, select: { id: true, name: true } });
    // A removed room keeps its history; the suffix added when it was removed is not shown.
    return new Map(rows.map((row) => [row.id, row.name.replace(/ \(removed \d+\)$/, '')]));
  }
}
