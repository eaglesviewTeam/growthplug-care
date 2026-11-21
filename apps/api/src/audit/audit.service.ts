import { Injectable, Logger } from '@nestjs/common';
import { PrismaService, Prisma } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';
import type { AuditEntryInput } from './interfaces/audit-entry.interface';

/**
 * Append-only record of who did what. A failed write is logged and never fails
 * the request that triggered it.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(actor: Pick<RequestUser, 'id' | 'name' | 'organisationId'> | null, entry: AuditEntryInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          organisationId: entry.organisationId ?? actor?.organisationId ?? null,
          actorId: actor?.id ?? null,
          actorName: actor?.name ?? 'System',
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          careHomeId: entry.careHomeId ?? null,
          metadata: (entry.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
          ipAddress: entry.ipAddress ?? null,
        },
      });
    } catch (error) {
      this.logger.error(`Audit write failed for ${entry.action}: ${error instanceof Error ? error.message : error}`);
    }
  }
}
