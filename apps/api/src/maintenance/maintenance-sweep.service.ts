import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { ENDED_ASSET_STATUSES, OPEN_WORK_ORDER_STATUSES, type RiskLevel } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { ASSET_ENTITY } from '../assets/constants/asset.constants';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { NotificationsService } from '../notifications/notifications.service';
import { ReferenceService } from '../reference/reference.service';
import { TasksService } from '../tasks/tasks.service';
import { ASSET_REMINDER_DAYS, WORK_ORDER_ENTITY, WORK_ORDER_REFERENCE_PREFIX } from './constants/maintenance.constants';
import { shouldGenerateWorkOrder } from './helpers/schedule.helper';
import { preventiveDueDate } from './helpers/work-order-due.helper';
import { SYSTEM_REPORTER_ID, parseScheduleChecklist } from './helpers/work-order.mapper';

const DAY = 86_400_000;
const link = (id: string) => `/maintenance/detail/?id=${id}`;
const day = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Daily sweep. Raises a planned job when a schedule comes due, and reminds people about assets whose
 * warranty ends or service falls due soon. Each reminder is sent once per item and date.
 */
@Injectable()
export class MaintenanceSweepService {
  private readonly logger = new Logger(MaintenanceSweepService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly references: ReferenceService,
    private readonly tasks: TasksService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron('10 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/maintenance-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Maintenance sweep: ${result.generated} jobs raised, ${result.reminded} reminders`);
  }

  async sweep(now = new Date()): Promise<{ generated: number; reminded: number }> {
    const today = startOfUtcDay(now);
    return { generated: await this.generatePlannedJobs(today), reminded: await this.remindAboutAssets(today) };
  }

  /** One planned job per schedule that has come due, unless the last one is still open. */
  private async generatePlannedJobs(today: Date): Promise<number> {
    const due = await this.prisma.maintenanceSchedule.findMany({
      where: { isActive: true, nextDueAt: { lte: today } },
      include: { asset: { select: { name: true, location: true, status: true } } },
    });
    let generated = 0;
    for (const schedule of due) {
      if (schedule.asset && ENDED_ASSET_STATUSES.includes(schedule.asset.status as never)) continue;
      const open = await this.prisma.workOrder.count({ where: { scheduleId: schedule.id, status: { in: [...OPEN_WORK_ORDER_STATUSES] as never[] } } });
      if (!shouldGenerateWorkOrder(schedule, today, open > 0)) continue;
      const priority = schedule.priority as RiskLevel;
      const reference = await this.references.next(schedule.organisationId, WORK_ORDER_REFERENCE_PREFIX);
      const order = await this.prisma.workOrder.create({
        data: {
          organisationId: schedule.organisationId,
          careHomeId: schedule.careHomeId,
          reference,
          type: 'PREVENTIVE',
          assetId: schedule.assetId,
          scheduleId: schedule.id,
          title: schedule.title,
          description: schedule.description,
          location: schedule.asset?.location ?? null,
          priority: priority as never,
          status: schedule.assigneeId ? 'ASSIGNED' : 'REPORTED',
          reportedById: SYSTEM_REPORTER_ID,
          assigneeId: schedule.assigneeId,
          dueDate: preventiveDueDate(priority, schedule.nextDueAt),
          checklistResults: parseScheduleChecklist(schedule.checklist).map((line) => ({ text: line.text, result: null })) as never,
          createdBy: CreatorHelper.system(),
        },
      });
      await this.activity.add(null, order.organisationId, WORK_ORDER_ENTITY, order.id, 'Planned job raised from its schedule', 'SYSTEM');
      if (schedule.assigneeId) {
        await this.tasks.createRecord(order.organisationId, { type: 'MAINTENANCE', title: `Job: ${order.title}`.slice(0, 200), description: reference, careHomeId: order.careHomeId, assigneeId: schedule.assigneeId, dueDate: order.dueDate, sourceType: WORK_ORDER_ENTITY, sourceId: order.id });
        await this.notifications.notify(order.organisationId, [schedule.assigneeId], { type: 'maintenance.assigned', title: 'A maintenance job has been assigned to you', body: reference, link: link(order.id) });
      } else {
        const leads = await this.access.usersWithPermission(order.organisationId, 'maintenance:assign', order.careHomeId);
        await this.notifications.notify(order.organisationId, leads, { type: 'maintenance.reported', title: 'A planned maintenance job needs someone to do it', body: reference, link: link(order.id) });
      }
      generated++;
    }
    return generated;
  }

  /** Warranty and service reminders, once per asset and date. */
  private async remindAboutAssets(today: Date): Promise<number> {
    const soon = new Date(today.getTime() + ASSET_REMINDER_DAYS * DAY);
    const assets = await this.prisma.asset.findMany({
      where: {
        status: { notIn: [...ENDED_ASSET_STATUSES] as never[] },
        OR: [{ warrantyExpiry: { gte: today, lte: soon } }, { nextServiceDue: { lte: soon } }],
      },
      include: { careHome: { select: { homeManagerId: true } } },
    });
    let reminded = 0;
    for (const asset of assets) {
      const reasons: Array<{ marker: string; title: string }> = [];
      if (asset.warrantyExpiry && asset.warrantyExpiry >= today && asset.warrantyExpiry <= soon) reasons.push({ marker: `Reminder sent: warranty expires ${day(asset.warrantyExpiry)}`, title: 'An asset warranty is about to end' });
      if (asset.nextServiceDue && asset.nextServiceDue <= soon) reasons.push({ marker: `Reminder sent: service due ${day(asset.nextServiceDue)}`, title: 'An asset is due for service' });
      for (const reason of reasons) {
        if (await this.prisma.activityEntry.count({ where: { organisationId: asset.organisationId, entityType: ASSET_ENTITY, entityId: asset.id, body: reason.marker } })) continue;
        const recipients = await this.recipientsFor(asset);
        if (!recipients.length) continue;
        await this.notifications.notify(asset.organisationId, recipients, { type: 'maintenance.asset_due', title: reason.title, body: asset.reference, link: `/assets/detail/?id=${asset.id}` });
        await this.activity.add(null, asset.organisationId, ASSET_ENTITY, asset.id, reason.marker, 'SYSTEM');
        reminded++;
      }
    }
    return reminded;
  }

  /** The owner when there is one; otherwise the home manager and the people who assign maintenance. */
  private async recipientsFor(asset: { organisationId: string; careHomeId: string | null; ownerId: string | null; careHome: { homeManagerId: string | null } | null }): Promise<string[]> {
    if (asset.ownerId) return [asset.ownerId];
    if (!asset.careHomeId) return [];
    const leads = await this.access.usersWithPermission(asset.organisationId, 'maintenance:assign', asset.careHomeId);
    return [...new Set([...leads, ...(asset.careHome?.homeManagerId ? [asset.careHome.homeManagerId] : [])])];
  }
}
