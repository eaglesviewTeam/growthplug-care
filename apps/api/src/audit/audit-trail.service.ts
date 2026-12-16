import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AuditTrailEntry, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ATTACHABLE_RECORDS } from '../evidence/constants/evidence.constants';
import type { FieldChange } from './helpers/change-diff.helper';

const MAX_ENTRIES = 200;

/** The change trail of one record: every edit, file, link and status change, newest first. */
@Injectable()
export class AuditTrailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** The home a record belongs to, after checking the viewer may see that kind of record there. */
  async assertCanSee(user: RequestUser, entityType: string, entityId: string): Promise<string> {
    const config = (ATTACHABLE_RECORDS as Record<string, { model: string; viewPermission: string }>)[entityType];
    if (!config) throw new BadRequestException('That kind of record has no change trail.');
    const delegate = this.prisma[config.model as 'risk'] as unknown as { findFirst(args: object): Promise<{ careHomeId: string } | null> };
    const row = await delegate.findFirst({ where: scopeToOrganisation(user.organisationId, { id: entityId }), select: { careHomeId: true } });
    if (!row) throw new NotFoundException('Record not found.');
    this.access.assertHome(user, config.viewPermission as PermissionKey, row.careHomeId);
    return row.careHomeId;
  }

  async forRecord(user: RequestUser, entityType: string, entityId: string): Promise<AuditTrailEntry[]> {
    await this.assertCanSee(user, entityType, entityId);
    const [logs, activity] = await Promise.all([
      this.prisma.auditLog.findMany({ where: { organisationId: user.organisationId, entityType, entityId }, orderBy: { createdAt: 'desc' }, take: MAX_ENTRIES }),
      this.prisma.activityEntry.findMany({ where: { organisationId: user.organisationId, entityType, entityId, kind: { not: 'COMMENT' } }, orderBy: { createdAt: 'desc' }, take: MAX_ENTRIES }),
    ]);
    const fromLogs = logs.map((row): AuditTrailEntry => {
      const metadata = (row.metadata ?? {}) as { changes?: FieldChange[]; note?: string };
      return { id: row.id, at: row.createdAt.toISOString(), actorName: row.actorName ?? 'System', action: row.action, summary: metadata.note ?? readable(row.action), changes: metadata.changes ?? [] };
    });
    const fromActivity = activity.map((row): AuditTrailEntry => ({ id: row.id, at: row.createdAt.toISOString(), actorName: row.authorName ?? 'System', action: `activity.${row.kind.toLowerCase()}`, summary: row.body, changes: [] }));
    return [...fromLogs, ...fromActivity].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_ENTRIES);
  }
}

/** "inspection.outcome.updated" becomes "Inspection outcome updated". */
function readable(action: string): string {
  const words = action.replace(/[._-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
