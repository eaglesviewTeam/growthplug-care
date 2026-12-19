import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ALL_PERMISSION_KEYS,
  ORGANISATION_ADMINISTRATOR_KEY,
  hasPermission,
  homeScopeFor,
  type HomeScope,
  type PermissionKey,
  type RequestUser,
  type ResolvedAccess,
} from '@growthplug-care/shared-types';

/**
 * Turns a user's role assignments into the permissions they hold, organisation-wide
 * and per care home. Resolved on every request so a changed role or an expired
 * delegation takes effect immediately.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(userId: string, organisationId: string): Promise<ResolvedAccess> {
    const now = new Date();
    const [assignments, homes] = await Promise.all([
      this.prisma.userRoleAssignment.findMany({
        where: {
          userId,
          organisationId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          role: { deletedAt: null },
        },
        include: { role: { select: { key: true, permissions: true } } },
      }),
      this.prisma.careHome.findMany({
        where: { organisationId },
        select: { id: true, regionId: true },
      }),
    ]);

    const organisation = new Set<PermissionKey>();
    const perHome = new Map<string, Set<PermissionKey>>();
    let organisationWide = false;

    for (const assignment of assignments) {
      // The Organisation Administrator always holds every permission, including ones added after the role was created.
      const granted = assignment.role.key === ORGANISATION_ADMINISTRATOR_KEY ? ALL_PERMISSION_KEYS : (assignment.role.permissions as PermissionKey[]);
      const keys = granted.filter(
        (key) => !assignment.readOnly || key.endsWith(':view'),
      );
      if (assignment.scopeType === 'ORGANISATION') {
        organisationWide = true;
        keys.forEach((key) => organisation.add(key));
        continue;
      }
      const homeIds =
        assignment.scopeType === 'CARE_HOME'
          ? [assignment.careHomeId]
          : homes.filter((home) => home.regionId === assignment.regionId).map((home) => home.id);
      for (const homeId of homeIds) {
        if (!homeId) continue;
        const set = perHome.get(homeId) ?? new Set<PermissionKey>();
        keys.forEach((key) => set.add(key));
        perHome.set(homeId, set);
      }
    }

    return {
      organisation: [...organisation],
      homes: Object.fromEntries([...perHome].map(([homeId, keys]) => [homeId, [...keys]])),
      allHomeIds: organisationWide ? homes.map((home) => home.id) : [],
    };
  }

  /** Throws unless the user holds the permission in that home (or organisation-wide). */
  assertHome(user: RequestUser, key: PermissionKey, careHomeId: string | null | undefined): void {
    const allowed = careHomeId
      ? hasPermission(user.access, key, careHomeId)
      : user.access.organisation.includes(key);
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this care home.');
    }
  }

  scope(user: RequestUser, key: PermissionKey): HomeScope {
    return homeScopeFor(user.access, key);
  }

  /** Where clause fragment limiting a `careHomeId` column to the user's homes. */
  homeFilter(user: RequestUser, key: PermissionKey, field = 'careHomeId') {
    const scope = this.scope(user, key);
    return scope.all ? {} : { [field]: { in: scope.homeIds } };
  }

  /** Users who hold a permission in a home, for approval notifications. */
  async usersWithPermission(organisationId: string, key: PermissionKey, careHomeId: string): Promise<string[]> {
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId, organisationId }, select: { regionId: true } });
    if (!home) return [];
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        organisationId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        readOnly: false,
        role: { deletedAt: null, permissions: { has: key } },
        user: { accountStatus: 'ACTIVE', deletedAt: null },
        AND: [
          {
            OR: [
              { scopeType: 'ORGANISATION' },
              { scopeType: 'CARE_HOME', careHomeId },
              ...(home.regionId ? [{ scopeType: 'REGION' as const, regionId: home.regionId }] : []),
            ],
          },
        ],
      },
      select: { userId: true },
    });
    return [...new Set(assignments.map((assignment) => assignment.userId))];
  }

  /** Everyone who works in a home: placed there, in its region, or organisation-wide. No permission is needed. */
  async usersWorkingIn(organisationId: string, careHomeId: string): Promise<string[]> {
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId, organisationId }, select: { regionId: true } });
    if (!home) return [];
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        organisationId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        user: { accountStatus: 'ACTIVE', deletedAt: null },
        AND: [{ OR: [{ scopeType: 'ORGANISATION' }, { scopeType: 'CARE_HOME', careHomeId }, ...(home.regionId ? [{ scopeType: 'REGION' as const, regionId: home.regionId }] : [])] }],
      },
      select: { userId: true },
    });
    return [...new Set(assignments.map((assignment) => assignment.userId))];
  }
}
