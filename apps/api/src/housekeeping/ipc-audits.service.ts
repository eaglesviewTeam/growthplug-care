import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { IpcAuditView, IpcTrendSeries, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { DAY_MS, DEFAULT_TREND_MONTHS, IPC_AUDIT_ENTITY, IPC_AUDIT_INTERVAL_DAYS } from './constants/housekeeping.constants';
import { CreateIpcAuditDto, IpcTrendQueryDto, ListIpcAuditsDto } from './dto/housekeeping.dto';
import { toIpcAuditView } from './helpers/housekeeping.mapper';
import { bucketIpcTrend, overallScore } from './helpers/ipc-trend.helper';
import { loadUserNames } from './helpers/user-names.helper';

const WITH_HOME = { careHome: { select: { name: true } } } as const;

/** Infection control audits (hand hygiene, PPE, environment) and how each home is trending. */
@Injectable()
export class IpcAuditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
  ) {}

  async list(user: RequestUser, query: ListIpcAuditsDto): Promise<Paginated<IpcAuditView>> {
    const today = startOfUtcDay();
    const base = { ...this.visibleTo(user), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) };
    const overdueIds = query.overdue === 'true' ? (await this.latestPerHome(base)).filter((audit) => audit.nextDueAt && audit.nextDueAt < today).map((audit) => audit.id) : null;
    const where = { ...base, ...dateRangeFilter(query, 'auditedAt'), ...(overdueIds ? { id: { in: overdueIds } } : {}), ...searchFilter(query.search, ['area', 'findings']) };
    const [rows, total] = await Promise.all([
      this.prisma.ipcAudit.findMany({ where, include: WITH_HOME, orderBy: [{ auditedAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.ipcAudit.count({ where }),
    ]);
    const latest = new Map((await this.latestPerHome({ ...base, careHomeId: { in: [...new Set(rows.map((row) => row.careHomeId))] } })).map((audit) => [audit.careHomeId, audit.id]));
    const names = await loadUserNames(this.prisma, rows.map((row) => row.auditorId));
    const data = rows.map((row) => toIpcAuditView(row, names, !!row.nextDueAt && row.nextDueAt < today && latest.get(row.careHomeId) === row.id));
    return Pagination.of(data, total, query) as unknown as Paginated<IpcAuditView>;
  }

  async create(user: RequestUser, dto: CreateIpcAuditDto): Promise<IpcAuditView> {
    this.access.assertHome(user, 'housekeeping:create', dto.careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } });
    if (!home) throw new BadRequestException('That care home does not exist.');
    const overall = overallScore([dto.handHygieneScore, dto.ppeScore, dto.environmentScore]);
    if (overall === null) throw new BadRequestException('Give at least one score.');
    const auditedAt = dto.auditedAt ? new Date(dto.auditedAt) : new Date();
    if (auditedAt.getTime() > Date.now() + DAY_MS) throw new BadRequestException('The audit date cannot be in the future.');
    const nextDueAt = dto.nextDueAt ? new Date(dto.nextDueAt) : new Date(auditedAt.getTime() + IPC_AUDIT_INTERVAL_DAYS * DAY_MS);
    const row = await this.prisma.ipcAudit.create({
      data: {
        organisationId: user.organisationId,
        careHomeId: home.id,
        area: dto.area.trim(),
        auditedAt,
        auditorId: user.id,
        handHygieneScore: dto.handHygieneScore ?? null,
        ppeScore: dto.ppeScore ?? null,
        environmentScore: dto.environmentScore ?? null,
        overallScore: overall,
        findings: dto.findings?.trim() || null,
        nextDueAt,
        createdBy: CreatorHelper.resolve(user),
      },
      include: WITH_HOME,
    });
    await this.auditLog.record(user, { action: 'ipc.audit.recorded', entityType: IPC_AUDIT_ENTITY, entityId: row.id, careHomeId: home.id, metadata: { overall } });
    return toIpcAuditView(row, new Map([[user.id, user.name]]), false);
  }

  /** Monthly averages per home for the last few months. */
  async trends(user: RequestUser, query: IpcTrendQueryDto): Promise<IpcTrendSeries[]> {
    const months = query.months ?? DEFAULT_TREND_MONTHS;
    const now = new Date();
    const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
    const rows = await this.prisma.ipcAudit.findMany({
      where: { ...this.visibleTo(user), auditedAt: { gte: since }, ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) },
      include: WITH_HOME,
      orderBy: { auditedAt: 'asc' },
    });
    const byHome = new Map<string, { name: string; audits: typeof rows }>();
    for (const row of rows) {
      const entry = byHome.get(row.careHomeId) ?? { name: row.careHome.name, audits: [] as typeof rows };
      entry.audits.push(row);
      byHome.set(row.careHomeId, entry);
    }
    return [...byHome].map(([careHomeId, entry]) => ({ careHomeId, careHomeName: entry.name, points: bucketIpcTrend(entry.audits, months, now) })).sort((a, b) => a.careHomeName.localeCompare(b.careHomeName));
  }

  /** The most recent audit for each home, used to tell whether the next one is overdue. */
  latestPerHome(where: object) {
    return this.prisma.ipcAudit.findMany({ where, distinct: ['careHomeId'], orderBy: [{ careHomeId: 'asc' }, { auditedAt: 'desc' }], select: { id: true, careHomeId: true, nextDueAt: true } });
  }

  private visibleTo(user: RequestUser) {
    return scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'housekeeping:view'));
  }
}
