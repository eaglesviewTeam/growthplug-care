import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { InsightsService } from './insights.service';

/** Daily sweep: regenerates insights (and the month's benchmark snapshot) for every active organisation. */
@Injectable()
export class InsightsSchedulerService {
  private readonly logger = new Logger(InsightsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly insights: InsightsService,
  ) {}

  @Cron('30 5 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/insights-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Insights sweep: ${result.organisations} organisation(s), ${result.created} new, ${result.resolved} resolved`);
  }

  async sweep(): Promise<{ organisations: number; created: number; updated: number; resolved: number }> {
    const organisations = await this.prisma.organisation.findMany({ where: { status: 'ACTIVE' }, select: { id: true } });
    const totals = { organisations: 0, created: 0, updated: 0, resolved: 0 };
    for (const organisation of organisations) {
      try {
        const result = await this.insights.generateAll(organisation.id);
        totals.organisations++;
        totals.created += result.created;
        totals.updated += result.updated;
        totals.resolved += result.resolved;
      } catch (error) {
        this.logger.error(`Insights could not be generated for one organisation: ${(error as Error).message}`);
      }
    }
    return totals;
  }
}
