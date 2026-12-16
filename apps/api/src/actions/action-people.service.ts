import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ActionPersonRole, ActionPersonView, PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';

/** Which permission makes someone a sensible choice for each part an action names. */
const PERMISSION_BY_ROLE: Record<'owner' | 'manager', PermissionKey> = { owner: 'correctiveAction:submit', manager: 'correctiveAction:close' };

/** The people an action can name for a care home, so nobody is offered who could not do the job there. */
@Injectable()
export class ActionPeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async forHome(user: RequestUser, careHomeId: string, role: ActionPersonRole): Promise<ActionPersonView[]> {
    this.access.assertHome(user, 'correctiveAction:view', careHomeId);
    const ids = role === 'staff' ? await this.access.usersWorkingIn(user.organisationId, careHomeId) : await this.access.usersWithPermission(user.organisationId, PERMISSION_BY_ROLE[role], careHomeId);
    if (!ids.length) return [];
    const people = await this.prisma.user.findMany({ where: { id: { in: ids }, organisationId: user.organisationId, accountStatus: { not: 'DEACTIVATED' } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } });
    return people.map((person) => ({ id: person.id, displayName: person.displayName }));
  }
}
