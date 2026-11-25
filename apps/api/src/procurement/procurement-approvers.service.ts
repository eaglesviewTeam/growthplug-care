import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { APPROVER_TIERS, HOME_APPROVAL_LIMIT_PENCE, REGION_APPROVAL_LIMIT_PENCE, canApproveTotal, fromPence, type ApproverTier } from '@growthplug-care/shared-types';
import type { ApproverStanding } from './interfaces/procurement.interface';

const APPROVE_KEY = 'procurement:approve';

/**
 * Works out how far a person's approval reaches for a home: the whole organisation, the home's region,
 * or only that home. The permission checks elsewhere say whether someone may approve at all; this says how much.
 */
@Injectable()
export class ProcurementApproversService {
  constructor(private readonly prisma: PrismaService) {}

  async tierFor(organisationId: string, userId: string, careHomeId: string): Promise<ApproverTier | null> {
    const standings = await this.standings(organisationId, careHomeId, userId);
    return standings[0]?.tier ?? null;
  }

  /** People who may approve a total for a home, for notifications and tasks. */
  async approversFor(organisationId: string, careHomeId: string, totalPence: number): Promise<string[]> {
    const standings = await this.standings(organisationId, careHomeId);
    return standings.filter((standing) => canApproveTotal(standing.tier, totalPence)).map((standing) => standing.userId);
  }

  /**
   * A where clause for requests this person could approve: in their homes, and no bigger than their level allows.
   * Organisation-wide approvers have no limit.
   */
  async approvalWhere(organisationId: string, userId: string): Promise<object> {
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId, userId, readOnly: false, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], role: { deletedAt: null, permissions: { has: APPROVE_KEY } } },
      select: { scopeType: true, careHomeId: true, regionId: true },
    });
    if (assignments.some((assignment) => assignment.scopeType === 'ORGANISATION')) return {};
    const regionIds = assignments.flatMap((assignment) => (assignment.scopeType === 'REGION' && assignment.regionId ? [assignment.regionId] : []));
    const homeIds = assignments.flatMap((assignment) => (assignment.scopeType === 'CARE_HOME' && assignment.careHomeId ? [assignment.careHomeId] : []));
    const clauses: object[] = [];
    if (regionIds.length) clauses.push({ careHome: { regionId: { in: regionIds } }, totalEstimate: { lte: fromPence(REGION_APPROVAL_LIMIT_PENCE) } });
    if (homeIds.length) clauses.push({ careHomeId: { in: homeIds }, totalEstimate: { lte: fromPence(HOME_APPROVAL_LIMIT_PENCE) } });
    return clauses.length ? { OR: clauses } : { id: 'none' };
  }

  private async standings(organisationId: string, careHomeId: string, userId?: string): Promise<ApproverStanding[]> {
    const home = await this.prisma.careHome.findFirst({ where: { id: careHomeId, organisationId }, select: { id: true, regionId: true } });
    if (!home) return [];
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        organisationId,
        ...(userId ? { userId } : {}),
        readOnly: false,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { deletedAt: null, permissions: { has: APPROVE_KEY } },
        user: { accountStatus: 'ACTIVE', deletedAt: null },
      },
      select: { userId: true, scopeType: true, careHomeId: true, regionId: true },
    });
    const best = new Map<string, ApproverTier>();
    for (const assignment of assignments) {
      let tier: ApproverTier | null = null;
      if (assignment.scopeType === 'ORGANISATION') tier = 'ORGANISATION';
      else if (assignment.scopeType === 'REGION' && home.regionId && assignment.regionId === home.regionId) tier = 'REGION';
      else if (assignment.scopeType === 'CARE_HOME' && assignment.careHomeId === home.id) tier = 'HOME';
      if (!tier) continue;
      const current = best.get(assignment.userId);
      if (!current || APPROVER_TIERS.indexOf(tier) > APPROVER_TIERS.indexOf(current)) best.set(assignment.userId, tier);
    }
    return [...best].map(([id, tier]) => ({ userId: id, tier })).sort((left, right) => APPROVER_TIERS.indexOf(right.tier) - APPROVER_TIERS.indexOf(left.tier));
  }
}
