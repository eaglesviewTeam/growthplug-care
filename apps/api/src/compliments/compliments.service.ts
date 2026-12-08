import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, type Compliment } from '@growthplug-care/db';
import type { ComplimentDetail, ComplimentSummary, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { COMPLIMENT_ENTITY, COMPLIMENT_REFERENCE_PREFIX } from './constants/compliment.constants';
import { CreateComplimentDto, ListComplimentsDto, UpdateComplimentDto } from './dto/compliment.dto';

const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null);

/** Compliments, kept next to complaints under Feedback and using the same permissions. */
@Injectable()
export class ComplimentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly references: ReferenceService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(user: RequestUser, query: ListComplimentsDto): Promise<Paginated<ComplimentSummary>> {
    const where = {
      ...this.visibleTo(user),
      ...dateRangeFilter(query, 'receivedAt'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.nature ? { nature: query.nature } : {}),
      ...(query.unacknowledged === 'true' ? { acknowledged: false } : {}),
      ...(query.staffId ? { staffIds: { has: query.staffId } } : {}),
      AND: [searchFilter(query.search, ['reference', 'providerName', 'details'])],
    };
    const [rows, total] = await Promise.all([
      this.prisma.compliment.findMany({ where, orderBy: { receivedAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.compliment.count({ where }),
    ]);
    const names = await this.namesFor(rows);
    return Pagination.of(rows.map((row) => this.summary(row, names)), total, query) as unknown as Paginated<ComplimentSummary>;
  }

  async get(user: RequestUser, id: string): Promise<ComplimentDetail> {
    const row = await this.requireRow(user, id);
    const names = await this.namesFor([row]);
    const resident = row.residentId ? await this.prisma.resident.findFirst({ where: { id: row.residentId }, select: { firstName: true, lastName: true } }) : null;
    return {
      ...this.summary(row, names),
      providerContact: row.providerContact, residentId: row.residentId, residentName: resident ? `${resident.firstName} ${resident.lastName}` : null,
      receivedById: row.receivedById, channel: row.channel, actionsTaken: row.actionsTaken, staffIds: row.staffIds,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null, acknowledgementMethod: row.acknowledgementMethod, createdAt: row.createdAt.toISOString(),
    };
  }

  async create(user: RequestUser, dto: CreateComplimentDto): Promise<ComplimentDetail> {
    this.access.assertHome(user, 'complaint:create', dto.careHomeId);
    const receivedAt = new Date(dto.receivedAt);
    if (receivedAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The date received cannot be in the future.');
    await this.assertLinks(user, dto.careHomeId, dto);
    const row = await this.prisma.compliment.create({
      data: {
        organisationId: user.organisationId, careHomeId: dto.careHomeId, reference: await this.references.next(user.organisationId, COMPLIMENT_REFERENCE_PREFIX),
        providerType: dto.providerType, providerName: text(dto.providerName) ?? null, providerContact: text(dto.providerContact) ?? null, receivedAt,
        residentId: dto.residentId ?? null, receivedById: dto.receivedById ?? user.id, channel: dto.channel, nature: dto.nature, details: dto.details.trim(),
        actionsTaken: text(dto.actionsTaken) ?? null, staffIds: dto.staffIds ?? [], shareWithTeam: dto.shareWithTeam ?? null, staffRecognition: dto.staffRecognition ?? null,
        ...this.acknowledgement(dto), sharedAt: dto.shareWithTeam ? new Date() : null, createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.tellStaff(user, row);
    await this.auditLog.record(user, { action: 'compliment.created', entityType: COMPLIMENT_ENTITY, entityId: row.id, careHomeId: row.careHomeId });
    return this.get(user, row.id);
  }

  async update(user: RequestUser, id: string, dto: UpdateComplimentDto): Promise<ComplimentDetail> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'complaint:edit', row.careHomeId);
    await this.assertLinks(user, row.careHomeId, dto);
    const sharingNow = dto.shareWithTeam === true && !row.sharedAt;
    const updated = await this.prisma.compliment.update({
      where: { id },
      data: {
        providerType: dto.providerType, providerName: text(dto.providerName), providerContact: text(dto.providerContact), receivedAt: dto.receivedAt ? new Date(dto.receivedAt) : undefined,
        residentId: dto.residentId, receivedById: dto.receivedById, channel: dto.channel, nature: dto.nature, details: dto.details?.trim(), actionsTaken: text(dto.actionsTaken),
        staffIds: dto.staffIds, shareWithTeam: dto.shareWithTeam, staffRecognition: dto.staffRecognition,
        ...(dto.acknowledged !== undefined ? this.acknowledgement(dto) : {}), ...(sharingNow ? { sharedAt: new Date() } : {}), updatedBy: CreatorHelper.resolve(user),
      },
    });
    if (sharingNow || (dto.staffIds && dto.staffIds.some((staff) => !row.staffIds.includes(staff)))) await this.tellStaff(user, updated);
    await this.auditLog.record(user, { action: 'compliment.updated', entityType: COMPLIMENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
    return this.get(user, id);
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    const row = await this.requireRow(user, id);
    this.access.assertHome(user, 'complaint:close', row.careHomeId);
    await this.prisma.compliment.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'compliment.removed', entityType: COMPLIMENT_ENTITY, entityId: id, careHomeId: row.careHomeId });
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private visibleTo(user: RequestUser) {
    return { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'complaint:view', 'careHomeId'), deletedAt: null };
  }

  private async requireRow(user: RequestUser, id: string): Promise<Compliment> {
    const row = await this.prisma.compliment.findFirst({ where: { ...this.visibleTo(user), id } });
    if (!row) throw new NotFoundException('Compliment not found.');
    return row;
  }

  private acknowledgement(dto: CreateComplimentDto | UpdateComplimentDto) {
    if (!dto.acknowledged) return { acknowledged: false, acknowledgedAt: null, acknowledgementMethod: null };
    return { acknowledged: true, acknowledgedAt: dto.acknowledgedAt ? new Date(dto.acknowledgedAt) : new Date(), acknowledgementMethod: dto.acknowledgementMethod ?? null };
  }

  /** Staff and residents named on the form must belong to this organisation; residents to this home. */
  private async assertLinks(user: RequestUser, careHomeId: string, dto: CreateComplimentDto | UpdateComplimentDto): Promise<void> {
    const people = [...new Set([...(dto.staffIds ?? []), ...(dto.receivedById ? [dto.receivedById] : [])])];
    const [found, resident] = await Promise.all([
      people.length ? this.prisma.user.count({ where: { id: { in: people }, organisationId: user.organisationId } }) : 0,
      dto.residentId ? this.prisma.resident.count({ where: { id: dto.residentId, organisationId: user.organisationId, careHomeId } }) : 1,
    ]);
    if (found !== people.length) throw new BadRequestException('One of the staff members was not found.');
    if (!resident) throw new BadRequestException('That resident is not in this care home.');
  }

  /** Staff named in a compliment hear about it, so recognition reaches them. */
  private async tellStaff(user: RequestUser, row: Compliment): Promise<void> {
    const recipients = row.staffIds.filter((id) => id !== user.id);
    if (!recipients.length) return;
    await this.notifications.notify(row.organisationId, recipients, { type: 'compliment.received', title: 'You were mentioned in a compliment', body: row.reference, link: `/compliance/feedback/compliments/detail/?id=${row.id}` });
  }

  private async namesFor(rows: Compliment[]) {
    const [people, homes] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.flatMap((row) => [row.receivedById, ...row.staffIds]))] } }, select: { id: true, displayName: true } }),
      this.prisma.careHome.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.careHomeId))] } }, select: { id: true, name: true } }),
    ]);
    return { people: new Map(people.map((person) => [person.id, person.displayName])), homes: new Map(homes.map((home) => [home.id, home.name])) };
  }

  private summary(row: Compliment, names: { people: Map<string, string>; homes: Map<string, string> }): ComplimentSummary {
    return {
      id: row.id, reference: row.reference, careHomeId: row.careHomeId, careHomeName: names.homes.get(row.careHomeId) ?? '', providerType: row.providerType, providerName: row.providerName,
      receivedAt: row.receivedAt.toISOString(), nature: row.nature, details: row.details, receivedByName: names.people.get(row.receivedById) ?? 'Unknown',
      staffNames: row.staffIds.map((id) => names.people.get(id) ?? 'Unknown'), shareWithTeam: row.shareWithTeam, staffRecognition: row.staffRecognition,
      acknowledged: row.acknowledged, sharedAt: row.sharedAt?.toISOString() ?? null,
    };
  }
}
