import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { toPence } from '@growthplug-care/shared-types';
import { APPROVAL_REMINDER_AFTER_DAYS, AWAITING_DELIVERY_STATUSES, PURCHASE_ORDER_ENTITY, PURCHASE_REQUEST_ENTITY } from './constants/procurement.constants';
import { ProcurementApproversService } from './procurement-approvers.service';

const DAY = 86_400_000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** Daily sweep: chases deliveries that have not arrived, and approvals that have waited too long. */
@Injectable()
export class ProcurementSchedulerService {
  private readonly logger = new Logger(ProcurementSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly approvers: ProcurementApproversService,
  ) {}

  @Cron('55 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/procurement-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Procurement sweep: ${result.overdueDeliveries} late deliveries, ${result.approvalReminders} approval reminders`);
  }

  async sweep(now = new Date()): Promise<{ overdueDeliveries: number; approvalReminders: number }> {
    return { overdueDeliveries: await this.chaseDeliveries(now), approvalReminders: await this.chaseApprovals(now) };
  }

  /** One reminder per order for each expected date, so a changed date reminds again. */
  private async chaseDeliveries(now: Date): Promise<number> {
    const today = new Date(new Date(now).setUTCHours(0, 0, 0, 0));
    const orders = await this.prisma.purchaseOrder.findMany({
      where: { status: { in: [...AWAITING_DELIVERY_STATUSES] as never[] }, expectedAt: { lt: today } },
      include: { careHome: { select: { homeManagerId: true } }, request: { select: { requestedById: true } } },
    });
    let reminded = 0;
    for (const order of orders) {
      const marker = `Reminder sent: delivery expected ${isoDate(order.expectedAt as Date)} is overdue`;
      if (await this.alreadySent(order.organisationId, PURCHASE_ORDER_ENTITY, order.id, marker)) continue;
      const recipients = [order.request?.requestedById, order.careHome.homeManagerId].filter((id): id is string => !!id);
      await this.notifications.notify(order.organisationId, recipients, { type: 'procurement.delivery_overdue', title: 'A delivery is overdue', body: order.reference, link: `/procurement/orders/detail/?id=${order.id}` });
      await this.activity.add(null, order.organisationId, PURCHASE_ORDER_ENTITY, order.id, marker, 'SYSTEM');
      reminded++;
    }
    return reminded;
  }

  /** Requests waiting for approval go back to the people who can approve them, once per day of waiting. */
  private async chaseApprovals(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - APPROVAL_REMINDER_AFTER_DAYS * DAY);
    const requests = await this.prisma.purchaseRequest.findMany({ where: { status: 'SUBMITTED', submittedAt: { lt: cutoff } } });
    let reminded = 0;
    for (const request of requests) {
      const marker = `Reminder sent: approval waiting since ${isoDate(request.submittedAt as Date)}`;
      if (await this.alreadySent(request.organisationId, PURCHASE_REQUEST_ENTITY, request.id, marker)) continue;
      const recipients = (await this.approvers.approversFor(request.organisationId, request.careHomeId, toPence(request.totalEstimate.toString()))).filter((id) => id !== request.requestedById);
      if (!recipients.length) continue;
      await this.notifications.notify(request.organisationId, recipients, { type: 'procurement.approval_waiting', title: 'A purchase request is still waiting for approval', body: request.reference, link: `/procurement/detail/?id=${request.id}` });
      await this.activity.add(null, request.organisationId, PURCHASE_REQUEST_ENTITY, request.id, marker, 'SYSTEM');
      reminded++;
    }
    return reminded;
  }

  private async alreadySent(organisationId: string, entityType: string, entityId: string, body: string): Promise<boolean> {
    return (await this.prisma.activityEntry.count({ where: { organisationId, entityType, entityId, body } })) > 0;
  }
}
