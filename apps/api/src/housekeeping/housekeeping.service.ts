import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ACTIVE_OUTBREAK_STATUSES, type HousekeepingStats, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DAY_MS } from './constants/housekeeping.constants';
import { IpcAuditsService } from './ipc-audits.service';

/** Counts for the dashboard and the housekeeping landing page. */
@Injectable()
export class HousekeepingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly ipcAudits: IpcAuditsService,
  ) {}

  /** Counts across the homes the user may see, narrowed to `homeIds`. */
  async stats(user: RequestUser, homeIds: string[]): Promise<HousekeepingStats> {
    const today = startOfUtcDay();
    const tomorrow = new Date(today.getTime() + DAY_MS);
    const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const visible = scopeToOrganisation(user.organisationId, this.access.homeFilter(user, 'housekeeping:view'));
    const base = { ...visible, careHomeId: { in: homeIds } };
    const [checksDueToday, checksOverdue, failedThisMonth, activeOutbreaks, latestAudits] = await Promise.all([
      this.prisma.cleaningCheck.count({ where: { ...base, completedAt: null, scheduledFor: { gte: today, lt: tomorrow } } }),
      this.prisma.cleaningCheck.count({ where: { ...base, completedAt: null, scheduledFor: { lt: today } } }),
      this.prisma.cleaningCheck.count({ where: { ...base, passed: false, completedAt: { gte: monthStart } } }),
      this.prisma.ipcOutbreak.count({ where: { ...base, status: { in: ACTIVE_OUTBREAK_STATUSES as never[] } } }),
      this.ipcAudits.latestPerHome(base),
    ]);
    const ipcAuditsOverdue = latestAudits.filter((audit) => audit.nextDueAt && audit.nextDueAt < today).length;
    return { checksDueToday, checksOverdue, failedThisMonth, activeOutbreaks, ipcAuditsOverdue };
  }

  /** The same counts for every home the user can see. */
  statsForUser(user: RequestUser): Promise<HousekeepingStats> {
    const scope = this.access.scope(user, 'housekeeping:view');
    return this.stats(user, scope.all ? user.access.allHomeIds : scope.homeIds);
  }
}
