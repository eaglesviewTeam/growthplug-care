import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { CareApprovalItem, CareChangeRequestView, CareHomeCareSettings, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARE_PLAN_ENTITY, IN_USE_PLAN_STATUSES, REVIEW_REMINDER_WINDOW_DAYS } from './constants/care.constants';
import { CreateChangeRequestDto, DecideChangeRequestDto, ListCareApprovalsDto } from './dto/care-approval.dto';
import { residentName } from './helpers/care.mapper';

interface QueueRow {
  id: string;
  residentId: string;
  careHomeId: string;
  title: string;
  by: string;
  at: Date;
  link: string;
}

/** Everything waiting on a manager, change requests from carers, and the care approval settings of a home. */
@Injectable()
export class CareApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly notifications: NotificationsService,
    private readonly residents: CareResidentService,
    private readonly scope: CareScopeService,
  ) {}

  async queue(user: RequestUser, query: ListCareApprovalsDto): Promise<Paginated<CareApprovalItem>> {
    const where = { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'clinical:approve'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}), ...(query.kind === 'FORM' ? { OR: [{ approverIds: { isEmpty: true } }, { approverIds: { has: user.id } }] } : {}) };
    const { rows, total } = await this.rows(query, where);
    const [people, homes] = await Promise.all([
      this.prisma.resident.findMany({ where: { id: { in: rows.map((row) => row.residentId) } }, select: { id: true, firstName: true, lastName: true } }),
      this.prisma.careHome.findMany({ where: { organisationId: user.organisationId as string }, select: { id: true, name: true } }),
    ]);
    const names = new Map(people.map((row) => [row.id, residentName(row)]));
    const homeNames = new Map(homes.map((row) => [row.id, row.name]));
    const data = rows.map((row) => ({ id: row.id, kind: query.kind as CareApprovalItem['kind'], title: row.title, residentName: names.get(row.residentId) ?? 'Unknown', careHomeName: homeNames.get(row.careHomeId) ?? '', requestedByName: row.by, requestedAt: row.at.toISOString(), link: row.link }));
    return Pagination.of(data, total, query) as unknown as Paginated<CareApprovalItem>;
  }

  async changeRequests(user: RequestUser, planId: string): Promise<CareChangeRequestView[]> {
    await this.requirePlan(user, planId, 'clinical:view');
    const rows = await this.prisma.carePlanChangeRequest.findMany({ where: { carePlanId: planId }, orderBy: { requestedAt: 'desc' }, take: 50 });
    return rows.map((row) => ({ id: row.id, carePlanId: row.carePlanId, description: row.description, status: row.status, requestedByName: row.requestedByName, requestedAt: row.requestedAt.toISOString(), decidedByName: row.decidedByName, decisionNote: row.decisionNote }));
  }

  async requestChange(user: RequestUser, planId: string, dto: CreateChangeRequestDto): Promise<CareChangeRequestView[]> {
    const plan = await this.requirePlan(user, planId, 'clinical:create');
    if (!(IN_USE_PLAN_STATUSES as string[]).includes(plan.status)) throw new ConflictException('Changes can be requested for a plan that is in use.');
    await this.prisma.carePlanChangeRequest.create({ data: { organisationId: plan.organisationId, careHomeId: plan.careHomeId, residentId: plan.residentId, carePlanId: planId, description: dto.description.trim(), requestedById: user.id, requestedByName: user.name } });
    const leads = await this.residents.clinicalLeads(plan.organisationId, plan.careHomeId, user.id);
    await this.notifications.notify(plan.organisationId, leads, { type: 'care.change_requested', title: 'A change to a care plan was requested', body: plan.reference, link: `/care/plans/detail/?id=${planId}` });
    await this.auditLog.record(user, { action: 'care.plan.change_requested', entityType: CARE_PLAN_ENTITY, entityId: planId, careHomeId: plan.careHomeId });
    return this.changeRequests(user, planId);
  }

  async decideChange(user: RequestUser, id: string, dto: DecideChangeRequestDto): Promise<CareChangeRequestView[]> {
    const row = await this.prisma.carePlanChangeRequest.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, 'clinical:approve') } });
    if (!row) throw new NotFoundException('Change request not found.');
    if (row.status !== 'OPEN') throw new ConflictException('This request has already been decided.');
    if (dto.decision === 'DECLINE' && (dto.note?.trim().length ?? 0) < 3) throw new BadRequestException('Say why the change is not being made.');
    await this.prisma.carePlanChangeRequest.update({ where: { id }, data: { status: dto.decision === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED', decidedById: user.id, decidedByName: user.name, decidedAt: new Date(), decisionNote: dto.note?.trim() || null } });
    await this.notifications.notify(row.organisationId, [row.requestedById], { type: 'care.change_decided', title: dto.decision === 'ACCEPT' ? 'Your care plan change was accepted' : 'Your care plan change was declined', body: '', link: `/care/plans/detail/?id=${row.carePlanId}` });
    await this.auditLog.record(user, { action: 'care.plan.change_decided', entityType: CARE_PLAN_ENTITY, entityId: row.carePlanId, careHomeId: row.careHomeId, metadata: { decision: dto.decision } });
    return this.changeRequests(user, row.carePlanId);
  }

  async settings(user: RequestUser, careHomeId: string): Promise<CareHomeCareSettings> {
    const home = await this.requireHome(user, 'clinical:view', careHomeId);
    return { careHomeId: home.id, allowCarePlanSelfApproval: home.allowCarePlanSelfApproval };
  }

  async saveSettings(user: RequestUser, careHomeId: string, allowCarePlanSelfApproval: boolean): Promise<CareHomeCareSettings> {
    await this.requireHome(user, 'clinical:configure', careHomeId);
    await this.prisma.careHome.update({ where: { id: careHomeId }, data: { allowCarePlanSelfApproval } });
    await this.auditLog.record(user, { action: 'care.settings.changed', entityType: 'CareHome', entityId: careHomeId, careHomeId, metadata: { allowCarePlanSelfApproval } });
    return { careHomeId, allowCarePlanSelfApproval };
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private async rows(query: ListCareApprovalsDto, where: Record<string, unknown>): Promise<{ rows: QueueRow[]; total: number }> {
    const page = { skip: query.skip, take: query.limit };
    if (query.kind === 'FORM') {
      const filter = { ...where, status: 'PENDING' as const };
      const [found, total] = await Promise.all([this.prisma.careFormResponse.findMany({ where: filter, orderBy: { submittedAt: 'asc' }, ...page }), this.prisma.careFormResponse.count({ where: filter })]);
      return { total, rows: found.map((row) => ({ ...row, title: row.formName, by: row.submittedByName, at: row.submittedAt, link: `/care/responses/?id=${row.id}` })) };
    }
    if (query.kind === 'CHANGE_REQUEST') {
      const filter = { ...where, status: 'OPEN' as const };
      const [found, total] = await Promise.all([this.prisma.carePlanChangeRequest.findMany({ where: filter, orderBy: { requestedAt: 'asc' }, ...page }), this.prisma.carePlanChangeRequest.count({ where: filter })]);
      return { total, rows: found.map((row) => ({ ...row, title: row.description.slice(0, 120), by: row.requestedByName, at: row.requestedAt, link: `/care/plans/detail/?id=${row.carePlanId}` })) };
    }
    const due = new Date(startOfUtcDay().getTime() + (REVIEW_REMINDER_WINDOW_DAYS + 1) * 86_400_000);
    const filter = query.kind === 'PLAN' ? { ...where, status: 'DRAFT' as const } : { ...where, status: { in: IN_USE_PLAN_STATUSES as never[] }, reviewDate: { lt: due } };
    const [found, total] = await Promise.all([this.prisma.carePlan.findMany({ where: filter as never, orderBy: query.kind === 'PLAN' ? { updatedAt: 'asc' } : { reviewDate: 'asc' }, ...page }), this.prisma.carePlan.count({ where: filter as never })]);
    const names = await this.residents.userNames(found.map((row) => row.authorId));
    return { total, rows: found.map((row) => ({ ...row, title: `${row.reference} · ${row.title}`, by: names.get(row.authorId) ?? 'Unknown', at: query.kind === 'PLAN' ? row.updatedAt : (row.reviewDate as Date), link: `/care/plans/detail/?id=${row.id}` })) };
  }

  private async requirePlan(user: RequestUser, id: string, key: 'clinical:view' | 'clinical:create') {
    const row = await this.prisma.carePlan.findFirst({ where: { ...scopeToOrganisation(user.organisationId as string, { id }), ...this.access.homeFilter(user, key), ...(await this.scope.records(user)) } });
    if (!row) throw new NotFoundException('Care plan not found.');
    return row;
  }

  private async requireHome(user: RequestUser, key: 'clinical:view' | 'clinical:configure', careHomeId: string) {
    this.access.assertHome(user, key, careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId, organisationId: user.organisationId as string } });
    if (!home) throw new NotFoundException('Care home not found.');
    return home;
  }
}
