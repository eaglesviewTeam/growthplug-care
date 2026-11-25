import type { PrismaService } from '@growthplug-care/db';

/** Display names for a set of user ids, for showing who did what. */
export async function loadUserNames(prisma: PrismaService, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  if (!wanted.length) return new Map();
  const users = await prisma.user.findMany({ where: { id: { in: wanted } }, select: { id: true, displayName: true } });
  return new Map(users.map((user) => [user.id, user.displayName]));
}
