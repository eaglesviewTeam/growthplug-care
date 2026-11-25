import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AuditLogView, Paginated, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { Pagination } from '../common/dto/pagination.dto';
import { dateRangeFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';

/** Entity types (comma separated) whose log entries need a permission on the record's home. */
const RESTRICTED_AUDIT_ENTITIES: Record<string, PermissionKey> = {
  SafeguardingCase: 'safeguarding:view',
  Resident: 'resident:view',
  'CarePlan,ResidentAssessment,CareObservation,CareOversight': 'clinical:view',
};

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
    // Entries about restricted records are shown only for homes where the viewer may read that kind of record.
    const hidden = Object.entries(RESTRICTED_AUDIT_ENTITIES).flatMap(([entityTypes, key]) => {
      const readable = this.access.scope(user, key);
      return readable.all ? [] : [{ entityType: { in: entityTypes.split(',') }, careHomeId: { notIn: readable.homeIds } }];
    });
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...(hidden.length ? { NOT: hidden } : {}),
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
