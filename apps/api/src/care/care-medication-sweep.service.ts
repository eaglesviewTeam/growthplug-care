import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { AccessService } from '../access/access.service';
import { NotificationsService } from '../notifications/notifications.service';
import { dueSlots, localDay } from './helpers/medication-schedule.helper';

const DEFAULT_TIMEZONE = 'Europe/London';
const DAY = 86_400_000;

/** Every quarter hour: tell the seniors about doses that passed their cut-off with nothing recorded. Each dose is raised once. */
@Injectable()
export class CareMedicationSweepService {
  private readonly logger = new Logger(CareMedicationSweepService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('*/15 * * * *')
  async scheduledSweep(): Promise<void> {
    // Also triggered over HTTP (POST /cron/medication-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const raised = await this.sweep();
    if (raised) this.logger.log(`Medication sweep: ${raised} missed doses raised`);
  }

  async sweep(now = new Date()): Promise<number> {
    const schedules = await this.prisma.medicationSchedule.findMany({ where: { isActive: true, isAsNeeded: false } });
    if (!schedules.length) return 0;
    const [homes, organisations] = await Promise.all([
      this.prisma.careHome.findMany({ where: { id: { in: [...new Set(schedules.map((row) => row.careHomeId))] } }, select: { id: true, timezone: true } }),
      this.prisma.organisation.findMany({ where: { id: { in: [...new Set(schedules.map((row) => row.organisationId))] } }, select: { id: true, timezone: true } }),
    ]);
    const homeZone = new Map(homes.map((row) => [row.id, row.timezone]));
    const organisationZone = new Map(organisations.map((row) => [row.id, row.timezone]));
    let raised = 0;
    for (const schedule of schedules) {
      const zone = homeZone.get(schedule.careHomeId) ?? organisationZone.get(schedule.organisationId) ?? DEFAULT_TIMEZONE;
      const days = [localDay(new Date(now.getTime() - DAY), zone), localDay(now, zone)];
      const passed = days.flatMap((day) => dueSlots(schedule.times, day, zone, schedule.startsOn?.toISOString().slice(0, 10) ?? null, schedule.endsOn?.toISOString().slice(0, 10) ?? null)).filter((dueAt) => now.getTime() - dueAt.getTime() > schedule.missedAfterMinutes * 60_000);
      for (const dueAt of passed) {
        if (await this.alreadyHandled(schedule.id, dueAt)) continue;
        await this.prisma.medicationMissedAlert.create({ data: { scheduleId: schedule.id, dueAt } });
        const seniors = await this.access.usersWithPermission(schedule.organisationId, 'medication:approve', schedule.careHomeId);
        // The notice does not name the resident; the link opens their chart.
        await this.notifications.notify(schedule.organisationId, seniors, { type: 'care.medication_missed', title: 'A dose has been missed', body: 'No record was made before the cut-off.', link: `/care/medication/chart/?id=${schedule.residentId}`, careHomeId: schedule.careHomeId });
        raised++;
      }
    }
    return raised;
  }

  private async alreadyHandled(scheduleId: string, dueAt: Date): Promise<boolean> {
    const [record, alert] = await Promise.all([
      this.prisma.medicationAdministration.findFirst({ where: { scheduleId, dueAt }, select: { id: true } }),
      this.prisma.medicationMissedAlert.findFirst({ where: { scheduleId, dueAt }, select: { id: true } }),
    ]);
    return !!record || !!alert;
  }
}
