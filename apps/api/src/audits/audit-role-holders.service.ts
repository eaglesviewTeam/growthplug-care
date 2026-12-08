import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { AuditRoleHolders, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';

/** Scope order when several people hold the role: someone based in the home first, then the region, then the organisation. */
const SCOPE_ORDER = { CARE_HOME: 0, REGION: 1, ORGANISATION: 2 } as const;

/** Finds who holds a role in each home, so an audit can be given to "the regional manager" of every home at once. */
@Injectable()
export class AuditRoleHoldersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Everyone holding the role in each home who can also carry out audits there, most local first. */
  async holders(user: RequestUser, roleId: string, careHomeIds: string[]): Promise<AuditRoleHolders[]> {
    const role = await this.prisma.role.findFirst({ where: { id: roleId, organisationId: user.organisationId, deletedAt: null }, select: { id: true } });
    if (!role) throw new BadRequestException('That role was not found.');
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: careHomeIds }, organisationId: user.organisationId }, select: { id: true, name: true, regionId: true } });
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId: user.organisationId, roleId, readOnly: false, deletedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], user: { accountStatus: 'ACTIVE', deletedAt: null } },
      select: { userId: true, scopeType: true, careHomeId: true, regionId: true, user: { select: { displayName: true } } },
    });
    const result: AuditRoleHolders[] = [];
    for (const home of homes) {
      const auditors = new Set(await this.access.usersWithPermission(user.organisationId, 'audit:submit', home.id));
      const covering = assignments
        .filter((entry) => entry.scopeType === 'ORGANISATION' || (entry.scopeType === 'CARE_HOME' && entry.careHomeId === home.id) || (entry.scopeType === 'REGION' && !!home.regionId && entry.regionId === home.regionId))
        .filter((entry) => auditors.has(entry.userId))
        .sort((first, second) => SCOPE_ORDER[first.scopeType as keyof typeof SCOPE_ORDER] - SCOPE_ORDER[second.scopeType as keyof typeof SCOPE_ORDER] || first.user.displayName.localeCompare(second.user.displayName));
      const people = [...new Map(covering.map((entry) => [entry.userId, { id: entry.userId, name: entry.user.displayName }])).values()];
      result.push({ careHomeId: home.id, careHomeName: home.name, people });
    }
    return result;
  }
}
