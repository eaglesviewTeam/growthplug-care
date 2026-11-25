import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AuditLogView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';

@Controller('audit-logs')
export class AuditController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  @Get()
  @RequirePermission('auditLog', 'view')
  async list(@CurrentUser() user: RequestUser, @Query() query: ListAuditLogsDto): Promise<Paginated<AuditLogView>> {
    const scope = this.access.scope(user, 'auditLog:view');
    const safeguarding = this.access.scope(user, 'safeguarding:view');
    const where = {
      ...scopeToOrganisation(user.organisationId),
      // Safeguarding entries are shown only for homes where the viewer may read safeguarding cases.
      ...(safeguarding.all ? {} : { NOT: { entityType: 'SafeguardingCase', careHomeId: { notIn: safeguarding.homeIds } } }),
      ...(scope.all ? {} : { careHomeId: { in: scope.homeIds } }),
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...searchFilter(query.search, ['action', 'actorName', 'entityType']),
      ...dateRangeFilter(query),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.limit }),
      this.prisma.auditLog.count({ where }),
    ]);
    const data = rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorName,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      careHomeId: row.careHomeId,
      metadata: row.metadata as Record<string, unknown> | null,
      createdAt: row.createdAt.toISOString(),
    }));
    return Pagination.of(data, total, query) as unknown as Paginated<AuditLogView>;
  }
}
