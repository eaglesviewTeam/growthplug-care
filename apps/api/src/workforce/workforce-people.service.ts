import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { hasPermission, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { WORKFORCE_USER_SELECT } from './helpers/workforce-user.select';
import type { PersonPlacement, WorkforceUserRow } from './interfaces/workforce-people.interface';

/** Who a person is, where they work, and whether the caller may see or change them. */
@Injectable()
export class WorkforcePeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Where clause fragment on User limiting to people in the given homes (directly, or through a region). */
  async membershipFilter(homeIds: string[]) {
    const regionIds = (await this.prisma.careHome.findMany({ where: { id: { in: homeIds } }, select: { regionId: true } })).map((home) => home.regionId).filter((id): id is string => !!id);
    return { assignments: { some: { deletedAt: null, OR: [{ careHomeId: { in: homeIds } }, { regionId: { in: regionIds } }] } } };
  }

  /** People the caller may see in the register: everyone with organisation-wide access, otherwise those in their homes. */
  async visibleTo(user: RequestUser, key: PermissionKey) {
    const scope = this.access.scope(user, key);
    return scope.all ? {} : this.membershipFilter(scope.homeIds);
  }

  async placements(organisationId: string, userIds: string[]): Promise<Map<string, PersonPlacement>> {
    const result = new Map<string, PersonPlacement>(userIds.map((id) => [id, { homes: [], roleKeys: [] }]));
    if (!userIds.length) return result;
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId, userId: { in: userIds }, deletedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      select: { userId: true, scopeType: true, regionId: true, careHomeId: true, role: { select: { key: true } }, careHome: { select: { id: true, name: true } } },
    });
    const regionIds = [...new Set(assignments.filter((entry) => entry.scopeType === 'REGION' && entry.regionId).map((entry) => entry.regionId as string))];
    const regionHomes = regionIds.length ? await this.prisma.careHome.findMany({ where: { organisationId, regionId: { in: regionIds } }, select: { id: true, name: true, regionId: true } }) : [];
    for (const entry of assignments) {
      const placement = result.get(entry.userId);
      if (!placement) continue;
      if (!placement.roleKeys.includes(entry.role.key)) placement.roleKeys.push(entry.role.key);
      const homes = entry.scopeType === 'CARE_HOME' && entry.careHome ? [entry.careHome] : entry.scopeType === 'REGION' ? regionHomes.filter((home) => home.regionId === entry.regionId) : [];
      for (const home of homes) if (!placement.homes.some((known) => known.id === home.id)) placement.homes.push({ id: home.id, name: home.name });
    }
    return result;
  }

  /** True when the caller holds the permission organisation-wide or in at least one of the person's homes. */
  canAct(user: RequestUser, key: PermissionKey, homeIds: string[]): boolean {
    return user.access.organisation.includes(key) || homeIds.some((id) => hasPermission(user.access, key, id));
  }

  /**
   * Finds a person the caller may act on. Someone who cannot see the person gets a 404 so the
   * register does not reveal who exists; someone who can see them but not change them gets a 403.
   */
  async require(user: RequestUser, key: PermissionKey, userId: string): Promise<{ row: WorkforceUserRow; placement: PersonPlacement }> {
    const row = await this.prisma.user.findFirst({ where: scopeToOrganisation(user.organisationId, { id: userId }), select: WORKFORCE_USER_SELECT });
    if (!row) throw new NotFoundException('That person was not found.');
    const placement = (await this.placements(user.organisationId, [userId])).get(userId) as PersonPlacement;
    const homeIds = placement.homes.map((home) => home.id);
    const isSelf = userId === user.id;
    const canView = isSelf || this.canAct(user, 'workforce:view', homeIds);
    if (!canView) throw new NotFoundException('That person was not found.');
    if (key !== 'workforce:view' && !this.canAct(user, key, homeIds)) throw new ForbiddenException('You do not have access to this person.');
    return { row: row as WorkforceUserRow, placement };
  }
}
