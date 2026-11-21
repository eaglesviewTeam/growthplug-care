import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@growthplug-care/db';

/** Rejects ids that are not active users of the organisation, so a record can never point at another organisation's user. */
export async function assertUsersBelongToOrganisation(
  prisma: PrismaService,
  organisationId: string,
  userIds: Array<string | null | undefined>,
): Promise<void> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))];
  if (!ids.length) return;
  const count = await prisma.user.count({ where: { id: { in: ids }, organisationId } });
  if (count !== ids.length) throw new BadRequestException('One of the selected people does not belong to this organisation.');
}
