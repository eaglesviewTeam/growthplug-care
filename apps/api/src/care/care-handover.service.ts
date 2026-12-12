import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { CareHandoverView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS } from './constants/care.constants';
import { CreateHandoverDto, ListHandoversDto } from './dto/care-handover.dto';
import { residentName } from './helpers/care.mapper';

/** Notes passed from the outgoing shift to the incoming one, with a record of who has read them. */
@Injectable()
export class CareHandoverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
  ) {}

  /** Notes about the whole home are seen by its staff; notes about a resident only by those who may see them. */
  async list(user: RequestUser, query: ListHandoversDto): Promise<Paginated<CareHandoverView>> {
    const restricted = this.scope.restrictedHomes(user);
    const assigned = restricted.length ? await this.scope.assignedResidentIds(user) : [];
    const search = query.search?.trim();
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...dateRangeFilter(query, 'createdAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(query.unread === 'true' ? { reads: { none: { userId: user.id } }, authorId: { not: user.id } } : {}),
      ...(search ? { note: { contains: search, mode: 'insensitive' as const } } : {}),
      ...(restricted.length ? { AND: [{ OR: [{ careHomeId: { notIn: restricted } }, { residentId: null }, { residentId: { in: assigned } }] }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.careHandover.findMany({ where, include: { reads: true }, orderBy: [{ createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.careHandover.count({ where }),
    ]);
    const people = await this.prisma.resident.findMany({ where: { id: { in: rows.flatMap((row) => [...(row.residentId ? [row.residentId] : []), ...row.attendedResidentIds]) } }, select: { id: true, firstName: true, lastName: true } });
    const names = new Map(people.map((row) => [row.id, residentName(row)]));
    const data = rows.map((row) => ({
      id: row.id, careHomeId: row.careHomeId, residentId: row.residentId, residentName: row.residentId ? names.get(row.residentId) ?? 'Unknown' : null,
      attendedResidents: row.attendedResidentIds.filter((residentId) => names.has(residentId) && (!restricted.includes(row.careHomeId) || assigned.includes(residentId))).map((residentId) => ({ id: residentId, name: names.get(residentId) as string })),
      note: row.note, isImportant: row.isImportant, authorId: row.authorId, authorName: row.authorName, createdAt: row.createdAt.toISOString(),
      readByMe: row.authorId === user.id || row.reads.some((read) => read.userId === user.id), readBy: row.reads.map((read) => read.userName),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<CareHandoverView>;
  }

  async create(user: RequestUser, dto: CreateHandoverDto): Promise<{ id: string }> {
    this.access.assertHome(user, 'clinical:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: dto.careHomeId, organisationId: user.organisationId as string }, select: { id: true } });
    if (!home) throw new NotFoundException('Care home not found.');
    if (dto.residentId) {
      const resident = await this.residents.require(user, dto.residentId, 'clinical:create', CARED_FOR_RESIDENT_STATUSES);
      if (resident.careHomeId !== home.id) throw new BadRequestException('That resident lives in another home.');
    }
    const attendedResidentIds = [...new Set(dto.attendedResidentIds ?? [])];
    if (attendedResidentIds.length) {
      const found = await this.prisma.resident.count({ where: { id: { in: attendedResidentIds }, careHomeId: home.id, organisationId: user.organisationId as string } });
      if (found !== attendedResidentIds.length) throw new BadRequestException('One of those residents does not live in this home.');
    }
    const now = new Date();
    const shift = await this.prisma.rotaShift.findFirst({ where: { userId: user.id, careHomeId: home.id, status: 'PUBLISHED', startAt: { lte: now }, endAt: { gte: new Date(now.getTime() - 3_600_000) } }, orderBy: { startAt: 'desc' } });
    const row = await this.prisma.careHandover.create({ data: { organisationId: user.organisationId as string, careHomeId: home.id, residentId: dto.residentId ?? null, shiftId: shift?.id ?? null, note: dto.note.trim(), attendedResidentIds, isImportant: dto.isImportant ?? false, authorId: user.id, authorName: user.name } });
    if (dto.residentId) await this.residents.log(user, dto.residentId, CARE_ACCESS_ACTIONS.handoverWritten);
    await this.auditLog.record(user, { action: 'care.handover.written', entityType: 'CareHandover', entityId: row.id, careHomeId: home.id });
    return { id: row.id };
  }

  async markRead(user: RequestUser, id: string): Promise<{ read: true }> {
    const row = await this.prisma.careHandover.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, 'clinical:view') } });
    if (!row) throw new NotFoundException('Handover note not found.');
    if (row.residentId) await this.residents.require(user, row.residentId, 'clinical:view');
    await this.prisma.careHandoverRead.upsert({ where: { handoverId_userId: { handoverId: id, userId: user.id } }, create: { handoverId: id, userId: user.id, userName: user.name }, update: {} });
    return { read: true };
  }
}
