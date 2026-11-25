import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { ESCALATION_TRIGGER_LABELS, type EscalationRuleView, type EscalationTrigger, type Paginated, type RequestUser } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ESCALATION_ENTITY } from './constants/escalation.constants';
import type { CreateEscalationRuleDto, ListEscalationRulesDto, UpdateEscalationRuleDto } from './dto/escalation-rule.dto';

/** The organisation's own rules for who hears about late work, and when. */
@Injectable()
export class EscalationRulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListEscalationRulesDto): Promise<Paginated<EscalationRuleView>> {
    const where = scopeToOrganisation(user.organisationId as string, {
      ...(query.trigger ? { trigger: query.trigger } : {}),
      ...(query.status === 'ACTIVE' ? { isActive: true } : query.status === 'INACTIVE' ? { isActive: false } : {}),
      ...(query.search?.trim() ? { name: { contains: query.search.trim(), mode: 'insensitive' as const } } : {}),
    });
    const [rows, total] = await Promise.all([
      this.prisma.escalationRule.findMany({ where, orderBy: [{ trigger: 'asc' }, { afterDays: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.escalationRule.count({ where }),
    ]);
    const names = await this.userNames(rows.flatMap((row) => row.notifyUserIds));
    return Pagination.of(rows.map((row) => this.toView(row, names)), total, query) as unknown as Paginated<EscalationRuleView>;
  }

  async create(user: RequestUser, dto: CreateEscalationRuleDto): Promise<EscalationRuleView> {
    await this.assertPeople(user.organisationId as string, dto.notifyUserIds);
    this.assertSomeoneIsNotified(dto.notifyHomeManager, dto.notifyRegionalManager, dto.notifyUserIds);
    const row = await this.prisma.escalationRule.create({
      data: {
        organisationId: user.organisationId as string,
        name: dto.name.trim(),
        trigger: dto.trigger,
        afterDays: dto.afterDays,
        notifyHomeManager: dto.notifyHomeManager,
        notifyRegionalManager: dto.notifyRegionalManager,
        notifyUserIds: [...new Set(dto.notifyUserIds)],
        isActive: dto.isActive ?? true,
        createdBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'escalation-rule.created', entityType: ESCALATION_ENTITY, entityId: row.id, metadata: { trigger: row.trigger } });
    return this.toView(row, await this.userNames(row.notifyUserIds));
  }

  async update(user: RequestUser, id: string, dto: UpdateEscalationRuleDto): Promise<EscalationRuleView> {
    const existing = await this.require(user, id);
    const next = {
      notifyHomeManager: dto.notifyHomeManager ?? existing.notifyHomeManager,
      notifyRegionalManager: dto.notifyRegionalManager ?? existing.notifyRegionalManager,
      notifyUserIds: dto.notifyUserIds ?? existing.notifyUserIds,
    };
    if (dto.notifyUserIds) await this.assertPeople(user.organisationId as string, dto.notifyUserIds);
    this.assertSomeoneIsNotified(next.notifyHomeManager, next.notifyRegionalManager, next.notifyUserIds);
    const row = await this.prisma.escalationRule.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        trigger: dto.trigger,
        afterDays: dto.afterDays,
        notifyHomeManager: dto.notifyHomeManager,
        notifyRegionalManager: dto.notifyRegionalManager,
        notifyUserIds: dto.notifyUserIds ? [...new Set(dto.notifyUserIds)] : undefined,
        isActive: dto.isActive,
        updatedBy: CreatorHelper.resolve(user),
      },
    });
    await this.auditLog.record(user, { action: 'escalation-rule.updated', entityType: ESCALATION_ENTITY, entityId: id, metadata: { trigger: row.trigger, isActive: row.isActive } });
    return this.toView(row, await this.userNames(row.notifyUserIds));
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    await this.require(user, id);
    await this.prisma.escalationRule.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: CreatorHelper.resolve(user), isActive: false } });
    await this.auditLog.record(user, { action: 'escalation-rule.deleted', entityType: ESCALATION_ENTITY, entityId: id });
  }

  private async require(user: RequestUser, id: string) {
    const row = await this.prisma.escalationRule.findFirst({ where: scopeToOrganisation(user.organisationId as string, { id }) });
    if (!row) throw new NotFoundException('Escalation rule not found.');
    return row;
  }

  /** A rule that tells nobody would run and do nothing, so it is refused up front. */
  private assertSomeoneIsNotified(homeManager: boolean, regionalManager: boolean, userIds: string[]): void {
    if (!homeManager && !regionalManager && !userIds.length) throw new BadRequestException('Choose at least one person or role to notify.');
  }

  private async assertPeople(organisationId: string, userIds: string[]): Promise<void> {
    const unique = [...new Set(userIds)];
    if (!unique.length) return;
    const found = await this.prisma.user.count({ where: scopeToOrganisation(organisationId, { id: { in: unique }, accountStatus: { not: 'DEACTIVATED' as const } }) });
    if (found !== unique.length) throw new BadRequestException('One of the people to notify does not exist or is no longer active.');
  }

  private async userNames(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((entry) => [entry.id, entry.displayName]));
  }

  private toView(
    row: { id: string; name: string; trigger: string; afterDays: number; notifyHomeManager: boolean; notifyRegionalManager: boolean; notifyUserIds: string[]; isActive: boolean; createdAt: Date },
    names: Map<string, string>,
  ): EscalationRuleView {
    const trigger = row.trigger as EscalationTrigger;
    return {
      id: row.id,
      name: row.name,
      trigger,
      triggerLabel: ESCALATION_TRIGGER_LABELS[trigger] ?? row.trigger,
      afterDays: row.afterDays,
      notifyHomeManager: row.notifyHomeManager,
      notifyRegionalManager: row.notifyRegionalManager,
      notifyUserIds: row.notifyUserIds,
      notifyUserNames: row.notifyUserIds.map((id) => names.get(id) ?? 'Former user'),
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
