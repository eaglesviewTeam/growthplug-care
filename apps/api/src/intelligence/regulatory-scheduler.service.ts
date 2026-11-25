import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EFFECTIVE_SOON_DAYS, NEW_UPDATE_REMINDER_DAYS, REGULATORY_ENTITY, REGULATORY_REMINDER_TYPE, SWEEP_CRON } from './constants/intelligence.constants';

const DAY = 86_400_000;
const MARKERS = { stale: 'Reminder sent: waiting for review', effective: 'Reminder sent: effective date is close' } as const;

/**
 * Daily: reminds the people who can edit insights about updates nobody has looked at for a week,
 * and about updates that take effect within 30 days and are not yet actioned. Each milestone is sent once per update.
 */
@Injectable()
export class RegulatorySchedulerService {
  private readonly logger = new Logger(RegulatorySchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
  ) {}

  @Cron(SWEEP_CRON)
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/intelligence-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Intelligence sweep: ${result.reminders} reminders`);
  }

  async sweep(now = new Date()): Promise<{ reminders: number }> {
    const today = startOfUtcDay(now);
    let reminders = 0;
    const organisations = await this.prisma.organisation.findMany({ select: { id: true } });
    for (const organisation of organisations) {
      const reviewers = await this.reviewers(organisation.id, now);
      if (!reviewers.length) continue;
      const updates = await this.prisma.regulatoryUpdate.findMany({ where: { organisationId: organisation.id, status: { in: ['NEW', 'REVIEWED'] } }, select: { id: true, status: true, createdAt: true, effectiveDate: true } });
      for (const update of updates) {
        const stale = update.status === 'NEW' && today.getTime() - update.createdAt.getTime() >= NEW_UPDATE_REMINDER_DAYS * DAY;
        const effectiveSoon = !!update.effectiveDate && update.effectiveDate.getTime() - today.getTime() <= EFFECTIVE_SOON_DAYS * DAY;
        for (const [due, marker] of [[stale, MARKERS.stale], [effectiveSoon, MARKERS.effective]] as const) {
          if (!due || (await this.alreadySent(organisation.id, update.id, marker))) continue;
          await this.notifications.notify(organisation.id, reviewers, {
            type: REGULATORY_REMINDER_TYPE,
            title: marker === MARKERS.stale ? 'A regulatory update is waiting for review' : 'A regulatory update takes effect soon',
            link: `/intelligence/regulatory/detail/?id=${update.id}`,
          });
          await this.activity.add(null, organisation.id, REGULATORY_ENTITY, update.id, marker, 'SYSTEM');
          reminders++;
        }
      }
    }
    return { reminders };
  }

  private alreadySent(organisationId: string, entityId: string, marker: string): Promise<boolean> {
    return this.prisma.activityEntry.count({ where: { organisationId, entityType: REGULATORY_ENTITY, entityId, kind: 'SYSTEM', body: marker } }).then((count) => count > 0);
  }

  /** People who hold insight:edit across the whole organisation. */
  private async reviewers(organisationId: string, now: Date): Promise<string[]> {
    const rows = await this.prisma.userRoleAssignment.findMany({
      where: {
        organisationId,
        scopeType: 'ORGANISATION',
        readOnly: false,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { deletedAt: null, permissions: { has: 'insight:edit' } },
        user: { accountStatus: 'ACTIVE', deletedAt: null },
      },
      select: { userId: true },
    });
    return [...new Set(rows.map((row) => row.userId))];
  }
}
