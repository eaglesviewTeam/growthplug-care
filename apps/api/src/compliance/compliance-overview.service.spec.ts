import type { PrismaService } from '@growthplug-care/db';
import type { PermissionKey, RequestUser } from '@growthplug-care/shared-types';
import type { AccessService } from '../access/access.service';
import { ComplianceOverviewService } from './compliance-overview.service';

const DAY_MS = 86_400_000;

/** A Prisma stand-in: every count returns `count`; findMany and findFirst return the rows given for that model. */
function serviceWith(permissions: PermissionKey[], rows: Record<string, unknown[]> = {}, count = 2) {
  const counted: string[] = [];
  const prisma = new Proxy({}, {
    get: (_target, model: string) => ({
      count: async () => { counted.push(model); return count; },
      findMany: async () => rows[model] ?? [],
      findFirst: async () => (rows[model] ?? [])[0] ?? null,
    }),
  });
  const access = {
    scope: (_user: RequestUser, key: PermissionKey) => ({ all: permissions.includes(key), homeIds: [] }),
    homeFilter: () => ({}),
  };
  return { service: new ComplianceOverviewService(prisma as unknown as PrismaService, access as unknown as AccessService), counted };
}

const user = { id: 'user-1', organisationId: 'org-1' } as RequestUser;

describe('ComplianceOverviewService', () => {
  it('leaves out every tile the person has no permission for', async () => {
    const { service, counted } = serviceWith(['compliance:view']);
    const summary = await service.summary(user, {});
    expect(summary.inspections).not.toBeNull();
    expect(summary.audits).toBeNull();
    expect(summary.actions).toBeNull();
    expect(summary.feedback).toBeNull();
    expect(counted).not.toContain('audit');
    expect(counted).not.toContain('correctiveAction');
  });

  it('shows the feedback tile with zero complaints when only incidents can be seen', async () => {
    const { service } = serviceWith(['incident:view'], {}, 4);
    const summary = await service.summary(user, {});
    expect(summary.feedback).toEqual({ openComplaints: 0, complimentsThisMonth: 0, openIncidents: 4 });
  });

  it('lists overdue items before ones due soon, then inspections waiting for approval', async () => {
    const now = Date.now();
    const { service } = serviceWith(['correctiveAction:view', 'audit:view', 'compliance:view'], {
      correctiveAction: [{ id: 'a1', reference: 'CA-1', title: 'Fix the fire door', dueDate: new Date(now + 3 * DAY_MS), careHomeId: null }],
      audit: [{ id: 'au1', reference: 'AU-1', title: 'Medicines audit', dueDate: new Date(now - 2 * DAY_MS), careHomeId: null }],
      cqcAssessment: [{ id: 'i1', reference: 'INS-1', name: 'Mock inspection', careHomeId: null }],
    });
    const { needsAttention } = await service.summary(user, {});
    expect(needsAttention.map((item) => [item.reference, item.state])).toEqual([['AU-1', 'OVERDUE'], ['CA-1', 'DUE_SOON'], ['INS-1', 'PENDING']]);
  });
});
