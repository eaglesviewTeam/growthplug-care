import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ContinuityContactView, ContinuityOverview, ContinuityStats, EmergencyView, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { NotFoundException } from '@nestjs/common';
import { ContinuityChecksService } from './continuity-checks.service';
import { ContinuityPlansService } from './continuity-plans.service';
import { DRILL_CHECK_TYPES } from './constants/continuity.constants';
import { toContact } from './helpers/continuity.mapper';

/** The overview tiles, dashboard counts and the one-page emergency view. */
@Injectable()
export class ContinuityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly plans: ContinuityPlansService,
    private readonly checks: ContinuityChecksService,
  ) {}

  /** Counts for the dashboard, limited to homes the user may see. */
  async stats(user: RequestUser, homeIds: string[]): Promise<ContinuityStats> {
    const [planCounts, checksOverdue] = await Promise.all([this.plans.stats(user, homeIds), this.checks.countOverdue(user, homeIds)]);
    return { activePlans: planCounts.activePlans, checksOverdue, plansNeverTested: planCounts.plansNeverTested, reviewsDue: planCounts.reviewsDue };
  }

  async overview(user: RequestUser, careHomeId?: string): Promise<ContinuityOverview> {
    if (careHomeId) this.access.assertHome(user, 'continuity:view', careHomeId);
    const scope = this.access.scope(user, 'continuity:view');
    const homeIds = careHomeId ? [careHomeId] : scope.all ? user.access.allHomeIds : scope.homeIds;
    const [stats, checksDueSoon, lastDrill] = await Promise.all([
      this.stats(user, homeIds),
      this.checks.countDueSoon(user, homeIds),
      this.prisma.preparednessRecord.findFirst({
        where: { organisationId: user.organisationId, check: { careHomeId: { in: homeIds }, checkType: { in: [...DRILL_CHECK_TYPES] as never[] } } },
        orderBy: { performedAt: 'desc' },
        select: { performedAt: true, outcome: true },
      }),
    ]);
    return { ...stats, checksDueSoon, lastDrillAt: lastDrill?.performedAt.toISOString() ?? null, lastDrillOutcome: (lastDrill?.outcome as 'PASS' | 'FAIL' | undefined) ?? null };
  }

  /** Everything needed in an emergency on one page: the live plans for the home and the people to ring. */
  async emergency(user: RequestUser, careHomeId: string): Promise<EmergencyView> {
    this.access.assertHome(user, 'continuity:view', careHomeId);
    const home = await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: careHomeId }), select: { id: true, name: true } });
    if (!home) throw new NotFoundException('Care home not found.');
    const rows = await this.prisma.continuityPlan.findMany({
      where: { organisationId: user.organisationId, status: 'ACTIVE', OR: [{ careHomeId }, { careHomeId: null }] },
      orderBy: [{ type: 'asc' }, { title: 'asc' }],
    });
    const contacts = await this.prisma.continuityContact.findMany({ where: { planId: { in: rows.map((row) => row.id) } }, orderBy: [{ priority: 'asc' }, { name: 'asc' }] });
    const byPlan = new Map<string, ContinuityContactView[]>();
    for (const contact of contacts) byPlan.set(contact.planId, [...(byPlan.get(contact.planId) ?? []), toContact(contact)]);
    const seen = new Set<string>();
    const priorityContacts = contacts.map(toContact).filter((contact) => {
      const key = `${contact.name.toLowerCase()}|${contact.phone}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return {
      careHomeId: home.id,
      careHomeName: home.name,
      generatedAt: new Date().toISOString(),
      plans: rows.map((row) => ({
        id: row.id,
        reference: row.reference,
        type: row.type as never,
        title: row.title,
        versionNumber: row.versionNumber,
        scenario: row.scenario,
        content: row.content,
        appliesTo: row.careHomeId ? 'HOME' : 'ORGANISATION',
        contacts: byPlan.get(row.id) ?? [],
      })),
      priorityContacts,
    };
  }
}
