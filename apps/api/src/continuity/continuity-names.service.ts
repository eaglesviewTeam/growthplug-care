import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';

/** Looks up display names for people referred to by id, so views never show a raw id. */
@Injectable()
export class ContinuityNamesService {
  constructor(private readonly prisma: PrismaService) {}

  async namesFor(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (!unique.length) return new Map();
    const users = await this.prisma.user.findMany({ where: { id: { in: unique } }, select: { id: true, displayName: true } });
    return new Map(users.map((user) => [user.id, user.displayName]));
  }
}
