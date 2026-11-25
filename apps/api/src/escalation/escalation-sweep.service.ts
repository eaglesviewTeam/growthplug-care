import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { EscalationTrigger } from '@growthplug-care/shared-types';
import { NotificationsService } from '../notifications/notifications.service';
import { EscalationCollectorService } from './escalation-collector.service';
import { ESCALATION_ENTITY, ESCALATION_MESSAGES } from './constants/escalation.constants';
import { escalationDedupeKey, escalationRecipients } from './helpers/escalation-selection.helper';
import type { OverdueItem } from './interfaces/overdue-item.interface';

const DAY_MS = 86_400_000;

/**
 * Daily sweep of the organisation's escalation rules. For every active rule it finds work that is late by
 * at least the rule's days and tells the people the rule names, once per item per rule.
 */
@Injectable()
export class EscalationSweepService {
  private readonly logger = new Logger(EscalationSweepService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly collector: EscalationCollectorService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 7 * * *')
  async scheduledSweep(): Promise<void> {
    // On Render and Cloud Run the sweep arrives over HTTP (POST /cron/escalation-sweep) instead.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Escalation sweep: ${result.rules} rules checked, ${result.escalated} items escalated`);
  }

  async sweep(now = new Date()): Promise<{ rules: number; escalated: number }> {
    const today = startOfUtcDay(now);
    const rules = await this.prisma.escalationRule.findMany({ where: { isActive: true } });
    let escalated = 0;
    for (const rule of rules) {
      const trigger = rule.trigger as EscalationTrigger;
      if (!ESCALATION_MESSAGES[trigger]) continue;
      // "Late by at least N days" means due on or before today minus N, and always at least a day ago.
      const cutoff = new Date(today.getTime() - Math.max(rule.afterDays, 1) * DAY_MS + DAY_MS);
      const items = await this.collector.collect(trigger, rule.organisationId, cutoff);
      escalated += await this.escalate(rule, trigger, items);
    }
    return { rules: rules.length, escalated };
  }

  private async escalate(rule: { id: string; organisationId: string; notifyHomeManager: boolean; notifyRegionalManager: boolean; notifyUserIds: string[] }, trigger: EscalationTrigger, items: OverdueItem[]): Promise<number> {
    if (!items.length) return 0;
    const keys = items.map((item) => escalationDedupeKey(rule.id, trigger, item.entityId));
    const sent = await this.prisma.activityEntry.findMany({ where: { organisationId: rule.organisationId, entityType: ESCALATION_ENTITY, entityId: { in: keys } }, select: { entityId: true } });
    const done = new Set(sent.map((entry) => entry.entityId));
    const homes = await this.managersOfHomes(items.map((item) => item.careHomeId));
    const message = ESCALATION_MESSAGES[trigger];
    let count = 0;
    for (const [index, item] of items.entries()) {
      if (done.has(keys[index])) continue;
      const managers = (item.careHomeId && homes.get(item.careHomeId)) || { homeManagerId: null, regionalManagerId: null };
      const recipients = escalationRecipients(rule, managers);
      if (!recipients.length) continue;
      await this.notifications.notify(rule.organisationId, recipients, { type: message.type, title: message.title, body: item.reference ?? undefined, link: item.link });
      await this.prisma.activityEntry.create({ data: { organisationId: rule.organisationId, entityType: ESCALATION_ENTITY, entityId: keys[index], kind: 'SYSTEM', body: `Escalated: ${trigger}`, authorName: 'System' } });
      count++;
    }
    return count;
  }

  private async managersOfHomes(homeIds: Array<string | null>) {
    const ids = [...new Set(homeIds.filter((id): id is string => !!id))];
    const homes = ids.length ? await this.prisma.careHome.findMany({ where: { id: { in: ids } }, select: { id: true, homeManagerId: true, region: { select: { managerId: true } } } }) : [];
    return new Map(homes.map((home) => [home.id, { homeManagerId: home.homeManagerId, regionalManagerId: home.region?.managerId ?? null }]));
  }
}
