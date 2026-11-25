import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { toPence, type PermissionKey } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { BUDGET_ENTITY, CONTRACT_ENTITY, LICENCE_ENTITY } from './constants/business.constants';
import { budgetStatus } from './helpers/budget-variance.helper';
import { assessContract, milestoneToSend } from './helpers/contract-status.helper';
import { assessLicence } from './helpers/renewal.helper';
import { financialYearOf } from './helpers/run-rate.helper';

const MILESTONE_PREFIX = 'Milestone sent: ';
const contractLink = (id: string) => `/business/contracts/detail/?id=${id}`;

/** Daily sweep: keeps contract and licence status in date, tells owners about milestones once each, and flags overspends. */
@Injectable()
export class BusinessSchedulerService {
  private readonly logger = new Logger(BusinessSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
  ) {}

  @Cron('50 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/business-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Business sweep: ${result.contractNotices} contract notices, ${result.licenceNotices} licence notices, ${result.overspendAlerts} overspend alerts`);
  }

  async sweep(now = new Date()): Promise<{ contractNotices: number; licenceNotices: number; overspendAlerts: number }> {
    return { contractNotices: await this.sweepContracts(now), licenceNotices: await this.sweepLicences(now), overspendAlerts: await this.sweepBudgets(now) };
  }

  /** Persists the derived status and sends each notice milestone to the owner once. */
  private async sweepContracts(now: Date): Promise<number> {
    const contracts = await this.prisma.businessContract.findMany({ where: { status: { not: 'TERMINATED' } }, include: { careHome: { select: { homeManagerId: true } } } });
    let sent = 0;
    for (const contract of contracts) {
      const assessment = assessContract(contract, now);
      if (assessment.status !== contract.status) await this.prisma.businessContract.update({ where: { id: contract.id }, data: { status: assessment.status } });
      const already = await this.sentMilestones(contract.organisationId, CONTRACT_ENTITY, contract.id);
      const milestone = milestoneToSend(assessment, already);
      if (!milestone) continue;
      const recipients = await this.recipients(contract.organisationId, contract.ownerId, contract.careHome?.homeManagerId ?? null, 'business:edit');
      await this.notifications.notify(contract.organisationId, recipients, {
        type: 'business.contract_notice',
        title: milestone === 'EXPIRED' ? 'A contract has expired' : milestone === 'NOTICE_PASSED' ? 'The notice date for a contract has passed' : 'A contract needs a decision before its notice date',
        body: contract.reference,
        link: contractLink(contract.id),
      });
      if (contract.ownerId && milestone !== 'EXPIRED') await this.ensureTask(contract.organisationId, contract.id, contract.reference, contract.ownerId, contract.careHomeId, assessment.noticeByDate);
      await this.activity.add(null, contract.organisationId, CONTRACT_ENTITY, contract.id, `${MILESTONE_PREFIX}${milestone}`, 'SYSTEM');
      sent++;
    }
    return sent;
  }

  /** A licence past its renewal date is marked expired; people hear 60 days, 30 days and when it lapses. */
  private async sweepLicences(now: Date): Promise<number> {
    const licences = await this.prisma.itLicence.findMany({ where: { status: 'ACTIVE', renewalDate: { not: null } }, include: { careHome: { select: { homeManagerId: true } } } });
    let sent = 0;
    for (const licence of licences) {
      const assessment = assessLicence(licence, now);
      if (assessment.renewalState === 'OVERDUE') await this.prisma.itLicence.update({ where: { id: licence.id }, data: { status: 'EXPIRED' } });
      if (!assessment.milestone) continue;
      const already = await this.sentMilestones(licence.organisationId, LICENCE_ENTITY, licence.id);
      if (already.has(assessment.milestone)) continue;
      const recipients = await this.recipients(licence.organisationId, licence.ownerId, licence.careHome?.homeManagerId ?? null, 'business:edit');
      await this.notifications.notify(licence.organisationId, recipients, {
        type: 'business.licence_renewal',
        title: assessment.milestone === 'RENEWAL_PASSED' ? 'A licence has passed its renewal date' : 'A licence is due for renewal',
        body: licence.name,
        link: '/business/?tab=licences',
      });
      await this.activity.add(null, licence.organisationId, LICENCE_ENTITY, licence.id, `${MILESTONE_PREFIX}${assessment.milestone}`, 'SYSTEM');
      sent++;
    }
    return sent;
  }

  /** One alert per budget line per month while it stays over budget. */
  private async sweepBudgets(now: Date): Promise<number> {
    const lines = await this.prisma.budgetLine.findMany({ where: { financialYear: financialYearOf(now) }, include: { careHome: { select: { homeManagerId: true } } } });
    const monthKey = now.toISOString().slice(0, 7);
    let sent = 0;
    for (const line of lines) {
      if (budgetStatus(toPence(line.budgetAmount.toString()), toPence(line.actualAmount.toString())) !== 'OVER') continue;
      const marker = `Overspend alert: ${line.category} ${monthKey}`;
      if ((await this.prisma.activityEntry.count({ where: { organisationId: line.organisationId, entityType: BUDGET_ENTITY, entityId: line.id, body: marker } })) > 0) continue;
      const recipients = await this.recipients(line.organisationId, null, line.careHome?.homeManagerId ?? null, 'business:edit');
      await this.notifications.notify(line.organisationId, recipients, { type: 'business.overspend', title: 'A budget has been overspent', body: line.category, link: '/business/?tab=overview' });
      await this.activity.add(null, line.organisationId, BUDGET_ENTITY, line.id, marker, 'SYSTEM');
      sent++;
    }
    return sent;
  }

  private async sentMilestones(organisationId: string, entityType: string, entityId: string): Promise<Set<string>> {
    const entries = await this.prisma.activityEntry.findMany({ where: { organisationId, entityType, entityId, kind: 'SYSTEM', body: { startsWith: MILESTONE_PREFIX } }, select: { body: true } });
    return new Set(entries.map((entry) => entry.body.slice(MILESTONE_PREFIX.length)));
  }

  /** The owner when there is one, otherwise the home manager, otherwise people who can edit finance records organisation-wide. */
  private async recipients(organisationId: string, ownerId: string | null, homeManagerId: string | null, key: PermissionKey): Promise<string[]> {
    if (ownerId) return [ownerId];
    if (homeManagerId) return [homeManagerId];
    const now = new Date();
    const rows = await this.prisma.userRoleAssignment.findMany({
      where: { organisationId, scopeType: 'ORGANISATION', readOnly: false, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], role: { deletedAt: null, permissions: { has: key } }, user: { accountStatus: 'ACTIVE', deletedAt: null } },
      select: { userId: true },
    });
    return [...new Set(rows.map((row) => row.userId))];
  }

  /** One open task per contract, due on the notice-by date. */
  private async ensureTask(organisationId: string, contractId: string, reference: string, ownerId: string, careHomeId: string | null, due: Date | null) {
    const open = await this.prisma.task.count({ where: { organisationId, sourceType: CONTRACT_ENTITY, sourceId: contractId, status: { in: ['OPEN', 'IN_PROGRESS'] } } });
    if (open) return;
    await this.tasks.createRecord(organisationId, { type: 'BUSINESS', title: 'Decide whether to renew or end a contract', description: reference, careHomeId, assigneeId: ownerId, dueDate: due, sourceType: CONTRACT_ENTITY, sourceId: contractId });
  }
}
