import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ResidentAppointment, ResidentCareNote } from '@growthplug-care/db';
import type { AppointmentKind, AppointmentStatus, AppointmentView, CareNoteCategory, CareNoteView, ContactOverviewRow, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CreateAppointmentDto, CreateCareNoteDto, ListAppointmentsDto, ListCareNotesDto, ListContactsDto, UpdateAppointmentDto } from './dto/resident-health.dto';

const LIST_LIMIT = 200;

/** Appointments, care notes and the people to contact, for the Health and wellbeing section. */
@Injectable()
export class CareResidentHealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  // ── appointments ──────────────────────────────────────────────────────────
  async appointments(user: RequestUser, query: ListAppointmentsDto, now = new Date()): Promise<AppointmentView[]> {
    const rows = await this.prisma.residentAppointment.findMany({
      where: {
        ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'clinical:view'),
        ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.residentId ? { residentId: query.residentId } : {}),
        ...(query.when === 'past' ? { startsAt: { lt: now } } : query.when === 'upcoming' ? { startsAt: { gte: now } } : {}),
      } as never,
      orderBy: { startsAt: query.when === 'past' ? 'desc' : 'asc' },
      take: LIST_LIMIT,
    });
    return this.appointmentViews(rows);
  }

  async createAppointment(user: RequestUser, dto: CreateAppointmentDto): Promise<AppointmentView> {
    const resident = await this.resident(user, dto.residentId, 'clinical:create');
    const row = await this.prisma.residentAppointment.create({
      data: { organisationId: user.organisationId as string, careHomeId: resident.careHomeId, residentId: resident.id, title: dto.title.trim(), kind: dto.kind, startsAt: new Date(dto.startsAt), location: dto.location?.trim() || null, withWhom: dto.withWhom?.trim() || null, notes: dto.notes?.trim() || null, createdBy: { id: user.id, name: user.name } },
    });
    await this.auditLog.record(user, { action: 'care.appointment.created', entityType: 'ResidentAppointment', entityId: row.id, careHomeId: row.careHomeId, metadata: { kind: row.kind } });
    return (await this.appointmentViews([row]))[0];
  }

  async updateAppointment(user: RequestUser, id: string, dto: UpdateAppointmentDto): Promise<AppointmentView> {
    const row = await this.prisma.residentAppointment.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!row) throw new NotFoundException('That appointment was not found.');
    this.access.assertHome(user, 'clinical:create', row.careHomeId);
    const updated = await this.prisma.residentAppointment.update({ where: { id }, data: { status: dto.status, outcome: dto.outcome?.trim() || row.outcome } });
    await this.auditLog.record(user, { action: 'care.appointment.updated', entityType: 'ResidentAppointment', entityId: id, careHomeId: row.careHomeId, metadata: { status: dto.status } });
    return (await this.appointmentViews([updated]))[0];
  }

  // ── care notes ────────────────────────────────────────────────────────────
  async notes(user: RequestUser, query: ListCareNotesDto): Promise<CareNoteView[]> {
    const rows = await this.prisma.residentCareNote.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'clinical:view'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.residentId ? { residentId: query.residentId } : {}), ...(query.category ? { category: query.category } : {}) } as never,
      orderBy: { recordedAt: 'desc' },
      take: LIST_LIMIT,
    });
    return this.noteViews(rows);
  }

  async addNote(user: RequestUser, dto: CreateCareNoteDto): Promise<CareNoteView> {
    const resident = await this.resident(user, dto.residentId, 'clinical:create');
    const body = dto.body.trim();
    if (!body) throw new BadRequestException('Write the note first.');
    const row = await this.prisma.residentCareNote.create({
      data: { organisationId: user.organisationId as string, careHomeId: resident.careHomeId, residentId: resident.id, category: dto.category, body, recordedById: user.id, recordedByName: user.name },
    });
    await this.auditLog.record(user, { action: 'care.note.added', entityType: 'ResidentCareNote', entityId: row.id, careHomeId: row.careHomeId, metadata: { category: row.category } });
    return (await this.noteViews([row]))[0];
  }

  // ── family and contacts ───────────────────────────────────────────────────
  async contacts(user: RequestUser, query: ListContactsDto): Promise<ContactOverviewRow[]> {
    const search = query.search?.trim();
    const residents = await this.prisma.resident.findMany({
      where: { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'resident:view'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) } as never,
      select: { id: true, firstName: true, lastName: true, careHomeId: true },
      take: 1000,
    });
    const byId = new Map(residents.map((row) => [row.id, row]));
    const rows = await this.prisma.residentContact.findMany({
      where: { residentId: { in: residents.map((row) => row.id) }, deletedAt: null, ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' as const } }, { relationship: { contains: search, mode: 'insensitive' as const } }] } : {}) },
      orderBy: [{ isNextOfKin: 'desc' }, { name: 'asc' }],
      take: 500,
    });
    return rows.map((row) => {
      const resident = byId.get(row.residentId);
      return { id: row.id, residentId: row.residentId, residentName: resident ? `${resident.firstName} ${resident.lastName}`.trim() : 'Resident', careHomeId: resident?.careHomeId ?? '', name: row.name, relationship: row.relationship, phone: row.phone, email: row.email, isNextOfKin: row.isNextOfKin, isEmergencyContact: row.isEmergencyContact, hasLastingPowerOfAttorney: row.hasLastingPowerOfAttorney };
    });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async resident(user: RequestUser, residentId: string, key: 'clinical:create') {
    const resident = await this.prisma.resident.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id: residentId }), select: { id: true, careHomeId: true } });
    if (!resident) throw new NotFoundException('That resident was not found.');
    this.access.assertHome(user, key, resident.careHomeId);
    return resident;
  }

  private async names(residentIds: string[]): Promise<Map<string, string>> {
    const rows = await this.prisma.resident.findMany({ where: { id: { in: [...new Set(residentIds)] } }, select: { id: true, firstName: true, lastName: true } });
    return new Map(rows.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
  }

  private async appointmentViews(rows: ResidentAppointment[]): Promise<AppointmentView[]> {
    const names = await this.names(rows.map((row) => row.residentId));
    return rows.map((row) => ({ id: row.id, careHomeId: row.careHomeId, residentId: row.residentId, residentName: names.get(row.residentId) ?? 'Resident', title: row.title, kind: row.kind as AppointmentKind, startsAt: row.startsAt.toISOString(), location: row.location, withWhom: row.withWhom, notes: row.notes, status: row.status as AppointmentStatus, outcome: row.outcome, createdByName: (row.createdBy as { name?: string }).name ?? 'Staff' }));
  }

  private async noteViews(rows: ResidentCareNote[]): Promise<CareNoteView[]> {
    const names = await this.names(rows.map((row) => row.residentId));
    return rows.map((row) => ({ id: row.id, careHomeId: row.careHomeId, residentId: row.residentId, residentName: names.get(row.residentId) ?? 'Resident', category: row.category as CareNoteCategory, body: row.body, recordedById: row.recordedById, recordedByName: row.recordedByName, recordedAt: row.recordedAt.toISOString() }));
  }
}
