import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { IncidentEscalationRuleView, RequestUser, RiskLevel } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { AuditService } from '../audit/audit.service';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { ESCALATED_TRIAGE_DUE_DAYS, INCIDENT_ENTITY } from './constants/incident.constants';
import { SaveEscalationRuleDto } from './dto/incident-settings.dto';
import { planEscalation, type EscalationPlan } from './helpers/incident-escalation.helper';

interface EscalationSubject {
  id: string;
  organisationId: string;
  careHomeId: string;
  categoryId: string;
  severity: RiskLevel;
  title: string;
  escalatedAt: Date | null;
}

/** Escalation rules: who must be told when an incident is serious. Also the code that tells them. */
@Injectable()
export class IncidentEscalationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
    private readonly tasks: TasksService,
    private readonly activity: ActivityService,
    private readonly auditLog: AuditService,
  ) {}

  // ── applying the rules ────────────────────────────────────────────────────
  async planFor(subject: Pick<EscalationSubject, 'organisationId' | 'categoryId' | 'severity'>): Promise<EscalationPlan> {
    const rules = await this.prisma.incidentEscalationRule.findMany({ where: scopeToOrganisation(subject.organisationId, { isActive: true }) });
    return planEscalation(rules as never, subject);
  }

  /**
   * Tells the right people when an incident meets a rule, once. The message is generic on purpose;
   * the link opens the permission-checked page. Returns true when this call escalated it.
   */
  async apply(user: RequestUser, subject: EscalationSubject): Promise<boolean> {
    if (subject.escalatedAt) return false;
    const plan = await this.planFor(subject);
    if (!plan.escalate) return false;

    const home = await this.prisma.careHome.findFirst({ where: { id: subject.careHomeId }, select: { homeManagerId: true } });
    const closers = await this.access.usersWithPermission(subject.organisationId, 'incident:close', subject.careHomeId);
    const recipients = [...new Set([...(plan.notifyHomeManager && home?.homeManagerId ? [home.homeManagerId] : []), ...plan.notifyUserIds, ...closers])].filter((id) => id !== user.id);

    await this.prisma.incident.update({ where: { id: subject.id }, data: { escalatedAt: new Date() } });
    await this.notifications.notify(subject.organisationId, recipients, { type: 'incident.escalated', title: 'An incident needs urgent attention', link: `/incidents/detail/?id=${subject.id}` });
    const due = startOfUtcDay();
    due.setUTCDate(due.getUTCDate() + ESCALATED_TRIAGE_DUE_DAYS);
    await this.tasks.createRecord(subject.organisationId, { type: 'INCIDENT', title: `Urgent: triage incident ${subject.title}`, careHomeId: subject.careHomeId, assigneeId: home?.homeManagerId ?? closers[0] ?? null, dueDate: due, sourceType: INCIDENT_ENTITY, sourceId: subject.id }, user);
    await this.activity.add(user, subject.organisationId, INCIDENT_ENTITY, subject.id, 'Escalated under the escalation rules', 'SYSTEM');
    await this.auditLog.record(user, { action: 'incident.escalated', entityType: INCIDENT_ENTITY, entityId: subject.id, careHomeId: subject.careHomeId, metadata: { severity: subject.severity } });
    return true;
  }

  // ── managing the rules ────────────────────────────────────────────────────
  async list(organisationId: string): Promise<IncidentEscalationRuleView[]> {
    const rows = await this.prisma.incidentEscalationRule.findMany({ where: scopeToOrganisation(organisationId), orderBy: { createdAt: 'asc' } });
    return this.toViews(organisationId, rows);
  }

  async create(user: RequestUser, dto: SaveEscalationRuleDto): Promise<IncidentEscalationRuleView> {
    await this.validate(user.organisationId, dto);
    const row = await this.prisma.incidentEscalationRule.create({ data: { ...this.data(dto), organisationId: user.organisationId, name: dto.name.trim(), createdBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'incident.rule.created', entityType: 'IncidentEscalationRule', entityId: row.id });
    return (await this.toViews(user.organisationId, [row]))[0];
  }

  async update(user: RequestUser, id: string, dto: SaveEscalationRuleDto): Promise<IncidentEscalationRuleView> {
    await this.require(user.organisationId, id);
    await this.validate(user.organisationId, dto);
    const row = await this.prisma.incidentEscalationRule.update({ where: { id }, data: { ...this.data(dto), name: dto.name.trim(), updatedBy: CreatorHelper.resolve(user) } });
    await this.auditLog.record(user, { action: 'incident.rule.updated', entityType: 'IncidentEscalationRule', entityId: id });
    return (await this.toViews(user.organisationId, [row]))[0];
  }

  async remove(user: RequestUser, id: string): Promise<void> {
    await this.require(user.organisationId, id);
    await this.prisma.incidentEscalationRule.delete({ where: { id }, data: { deletedBy: CreatorHelper.resolve(user) } } as never);
    await this.auditLog.record(user, { action: 'incident.rule.deleted', entityType: 'IncidentEscalationRule', entityId: id });
  }

  private data(dto: SaveEscalationRuleDto) {
    return {
      minimumSeverity: dto.minimumSeverity as never,
      categoryId: dto.categoryId ?? null,
      notifyHomeManager: dto.notifyHomeManager ?? true,
      notifyUserIds: dto.notifyUserIds ?? [],
      requireExternalReview: dto.requireExternalReview ?? false,
      isActive: dto.isActive ?? true,
    };
  }

  private async require(organisationId: string, id: string) {
    const row = await this.prisma.incidentEscalationRule.findFirst({ where: scopeToOrganisation(organisationId, { id }) });
    if (!row) throw new NotFoundException('Escalation rule not found.');
    return row;
  }

  private async validate(organisationId: string, dto: SaveEscalationRuleDto) {
    if (dto.categoryId && !(await this.prisma.incidentCategory.count({ where: scopeToOrganisation(organisationId, { id: dto.categoryId }) }))) throw new BadRequestException('That category does not exist.');
    const people = [...new Set(dto.notifyUserIds ?? [])];
    if (people.length && (await this.prisma.user.count({ where: { id: { in: people }, organisationId, accountStatus: { not: 'DEACTIVATED' } } })) !== people.length) {
      throw new BadRequestException('One of the people to notify does not belong to this organisation.');
    }
  }

  private async toViews(organisationId: string, rows: any[]): Promise<IncidentEscalationRuleView[]> {
    const userIds = [...new Set(rows.flatMap((row) => row.notifyUserIds as string[]))];
    const categoryIds = [...new Set(rows.map((row) => row.categoryId).filter(Boolean))] as string[];
    const [users, categories] = await Promise.all([
      userIds.length ? this.prisma.user.findMany({ where: { id: { in: userIds }, organisationId }, select: { id: true, displayName: true } }) : Promise.resolve([] as Array<{ id: string; displayName: string }>),
      categoryIds.length ? this.prisma.incidentCategory.findMany({ where: scopeToOrganisation(organisationId, { id: { in: categoryIds } }), select: { id: true, name: true } }) : Promise.resolve([] as Array<{ id: string; name: string }>),
    ]);
    const userNames = new Map(users.map((entry) => [entry.id, entry.displayName]));
    const categoryNames = new Map(categories.map((entry) => [entry.id, entry.name]));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      minimumSeverity: row.minimumSeverity,
      categoryId: row.categoryId,
      categoryName: row.categoryId ? (categoryNames.get(row.categoryId) ?? null) : null,
      notifyHomeManager: row.notifyHomeManager,
      notifyUserIds: row.notifyUserIds,
      notifyUserNames: (row.notifyUserIds as string[]).map((id) => userNames.get(id)).filter(Boolean) as string[],
      requireExternalReview: row.requireExternalReview,
      isActive: row.isActive,
    }));
  }
}
