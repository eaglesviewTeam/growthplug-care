import type { PrismaService } from '@growthplug-care/db';
import type { ReportContext, ReportHome } from '../interfaces/report-definition.interface';

/** Display names for a set of user ids, in one query. Missing or removed users are absent from the map. */
export async function userNames(prisma: PrismaService, organisationId: string, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (!unique.length) return new Map();
  const users = await prisma.user.findMany({ where: { organisationId, id: { in: unique } }, select: { id: true, displayName: true } });
  return new Map(users.map((user) => [user.id, user.displayName]));
}

export const homeLookup = (context: ReportContext): Map<string, ReportHome> => new Map(context.homes.map((home) => [home.id, home]));
