import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { CareFormAssignmentHistoryEntry, CareFormAssignmentView, CareFormAudience, CareFormFrequency, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CARE_FORM_ASSIGNMENT_ENTITY } from './constants/care-form.constants';
import { CreateFormAssignmentDto, ListFormAssignmentsDto, UpdateFormAssignmentDto } from './dto/care-form-assignment.dto';
import { CareFormsService } from './care-forms.service';

const asDate = (value?: string | null) => (value ? new Date(value) : null);
const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;

/**
 * Which forms must be filled in, about whom and how often. With no dates a form is expected indefinitely; a row for one
 * resident or person replaces the row that covers everyone, so each can have their own period and frequency.
 */
@Injectable()
export class CareFormAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly forms: CareFormsService,
  ) {}

  async list(user: RequestUser, query: ListFormAssignmentsDto): Promise<Paginated<CareFormAssignmentView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      deletedAt: null,
      audience: query.audience,
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.formKey ? { formKey: query.formKey } : {}),
      ...(query.search?.trim() ? { formName: { contains: query.search.trim(), mode: 'insensitive' as const } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.careFormAssignment.findMany({ where: where as never, orderBy: [{ formName: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.careFormAssignment.count({ where: where as never }),
    ]);
    return Pagination.of(await this.views(user.organisationId as string, rows), total, query) as unknown as Paginated<CareFormAssignmentView>;
  }

  async create(user: RequestUser, dto: CreateFormAssignmentDto): Promise<CareFormAssignmentView> {
    this.access.assertHome(user, 'clinical:assign', dto.careHomeId);
    const organisationId = user.organisationId as string;
    const form = (await this.forms.effective(organisationId, dto.careHomeId ?? null)).find((row) => row.key === dto.formKey && row.status === 'PUBLISHED');
    if (!form) throw new NotFoundException('That form is not in use.');
    this.checkDates(dto.startsOn, dto.endsOn);
    if (dto.audience === 'RESIDENT' && form.applicability === 'STAFF') throw new BadRequestException('That is a staff form. It cannot be given to residents.');
    if (dto.audience === 'STAFF' && form.applicability !== 'STAFF') throw new BadRequestException('That is a resident form. Choose a staff form.');
    if (dto.audience === 'RESIDENT' && dto.staffUserId) throw new BadRequestException('A form for residents is not assigned to a staff member.');
    if (dto.audience === 'STAFF' && dto.residentId) throw new BadRequestException('A form for staff is not assigned to a resident.');
    let careHomeId = dto.careHomeId ?? null;
    if (dto.residentId) {
      const resident = await this.prisma.resident.findFirst({ where: { id: dto.residentId, organisationId }, select: { careHomeId: true } });
      if (!resident) throw new NotFoundException('Resident not found.');
      this.access.assertHome(user, 'clinical:assign', resident.careHomeId);
      careHomeId = resident.careHomeId;
    }
    if (dto.staffUserId && !(await this.prisma.user.count({ where: { id: dto.staffUserId, organisationId, deletedAt: null } }))) throw new NotFoundException('Staff member not found.');
    const row = await this.prisma.careFormAssignment.create({
      data: { organisationId, careHomeId, formKey: form.key, formName: form.name, audience: dto.audience, residentId: dto.residentId ?? null, staffUserId: dto.staffUserId ?? null, frequency: dto.frequency, startsOn: asDate(dto.startsOn), endsOn: asDate(dto.endsOn), createdById: user.id },
    });
    await this.record(user, 'care.form_assignment.created', row, { frequency: row.frequency });
    return (await this.views(organisationId, [row]))[0];
  }

  async update(user: RequestUser, id: string, dto: UpdateFormAssignmentDto): Promise<CareFormAssignmentView> {
    const row = await this.require(user, id);
    this.checkDates(dto.startsOn === undefined ? day(row.startsOn) ?? undefined : dto.startsOn ?? undefined, dto.endsOn === undefined ? day(row.endsOn) ?? undefined : dto.endsOn ?? undefined);
    const updated = await this.prisma.careFormAssignment.update({
      where: { id },
      data: { ...(dto.frequency ? { frequency: dto.frequency } : {}), ...(dto.startsOn !== undefined ? { startsOn: asDate(dto.startsOn) } : {}), ...(dto.endsOn !== undefined ? { endsOn: asDate(dto.endsOn) } : {}), ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}) },
    });
    const changed = [dto.frequency && dto.frequency !== row.frequency ? `frequency ${row.frequency} to ${dto.frequency}` : '', dto.startsOn !== undefined ? 'start date' : '', dto.endsOn !== undefined ? 'end date' : '', dto.isActive !== undefined && dto.isActive !== row.isActive ? (dto.isActive ? 'switched on' : 'switched off') : ''].filter(Boolean).join(', ');
    await this.record(user, 'care.form_assignment.updated', updated, { changed });
    return (await this.views(user.organisationId as string, [updated]))[0];
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.require(user, id);
    await this.prisma.careFormAssignment.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.record(user, 'care.form_assignment.removed', row, {});
  }

  async history(user: RequestUser, id: string): Promise<CareFormAssignmentHistoryEntry[]> {
    const row = await this.require(user, id, 'clinical:view');
    const entries = await this.prisma.auditLog.findMany({ where: { organisationId: row.organisationId, entityType: CARE_FORM_ASSIGNMENT_ENTITY, entityId: id }, orderBy: { createdAt: 'desc' }, take: 100 });
    return entries.map((entry) => ({ action: `${entry.action.replace('care.form_assignment.', '')}${(entry.metadata as { changed?: string } | null)?.changed ? `: ${(entry.metadata as { changed: string }).changed}` : ''}`, byName: entry.actorName, at: entry.createdAt.toISOString() }));
  }

  private checkDates(startsOn?: string, endsOn?: string) {
    if (startsOn && endsOn && endsOn < startsOn) throw new BadRequestException('The end date cannot be before the start date.');
  }

  private async require(user: RequestUser, id: string, key: 'clinical:assign' | 'clinical:view' = 'clinical:assign') {
    const row = await this.prisma.careFormAssignment.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), deletedAt: null } });
    if (!row) throw new NotFoundException('Assignment not found.');
    this.access.assertHome(user, key, row.careHomeId ?? undefined);
    return row;
  }

  private record(user: RequestUser, action: string, row: { id: string; careHomeId: string | null; formName: string }, metadata: Record<string, unknown>) {
    return this.auditLog.record(user, { action, entityType: CARE_FORM_ASSIGNMENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId ?? undefined, metadata: { form: row.formName, ...metadata } });
  }

  private async views(organisationId: string, rows: Awaited<ReturnType<PrismaService['careFormAssignment']['findMany']>>): Promise<CareFormAssignmentView[]> {
    const [homes, residents, staff] = await Promise.all([
      this.prisma.careHome.findMany({ where: { organisationId }, select: { id: true, name: true } }),
      this.prisma.resident.findMany({ where: { id: { in: rows.map((row) => row.residentId).filter((id): id is string => !!id) } }, select: { id: true, firstName: true, lastName: true } }),
      this.prisma.user.findMany({ where: { id: { in: rows.map((row) => row.staffUserId).filter((id): id is string => !!id) } }, select: { id: true, firstName: true, lastName: true } }),
    ]);
    const homeNames = new Map(homes.map((row) => [row.id, row.name]));
    const residentNames = new Map(residents.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    const staffNames = new Map(staff.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    return rows.map((row) => ({
      id: row.id, careHomeId: row.careHomeId, careHomeName: row.careHomeId ? homeNames.get(row.careHomeId) ?? null : null, formKey: row.formKey, formName: row.formName,
      audience: row.audience as CareFormAudience, residentId: row.residentId, residentName: row.residentId ? residentNames.get(row.residentId) ?? null : null,
      staffUserId: row.staffUserId, staffName: row.staffUserId ? staffNames.get(row.staffUserId) ?? null : null, frequency: row.frequency as CareFormFrequency,
      startsOn: day(row.startsOn), endsOn: day(row.endsOn), isActive: row.isActive, overridesEveryone: !!(row.residentId || row.staffUserId), updatedAt: row.updatedAt.toISOString(),
    }));
  }
}
