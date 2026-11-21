import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ActivityView, RequestUser } from '@growthplug-care/shared-types';

/** Comments and status history attached to a record. Callers verify access to the record first. */
@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organisationId: string, entityType: string, entityId: string): Promise<ActivityView[]> {
    const rows = await this.prisma.activityEntry.findMany({
      where: { organisationId, entityType, entityId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      body: row.body,
      authorName: row.authorName,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async add(
    actor: Pick<RequestUser, 'id' | 'name' | 'organisationId'> | null,
    organisationId: string,
    entityType: string,
    entityId: string,
    body: string,
    kind: 'COMMENT' | 'STATUS_CHANGE' | 'SYSTEM' = 'COMMENT',
  ): Promise<void> {
    await this.prisma.activityEntry.create({
      data: { organisationId, entityType, entityId, kind, body, authorId: actor?.id ?? null, authorName: actor?.name ?? 'System' },
    });
  }
}
