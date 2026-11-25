import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TasksService } from '../tasks/tasks.service';
import { DAY_MS, TRANSPORT_BOOKING_ENTITY, VEHICLE_ENTITY } from './constants/transport.constants';
import { daysUntil, reminderMilestone } from './helpers/vehicle-compliance.helper';

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export interface TransportSweepResult {
  remindersSent: number;
  tasksCreated: number;
}

/**
 * Daily sweep. A vehicle date is reminded about at 60, 30 and 7 days and on the day it lapses,
 * each once: the marker names the date and the stage, so a renewed date starts afresh.
 */
@Injectable()
export class TransportSchedulerService {
  private readonly logger = new Logger(TransportSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notifications: NotificationsService,
    private readonly activity: ActivityService,
    private readonly tasks: TasksService,
  ) {}

  @Cron('35 6 * * *')
  async scheduledSweep(): Promise<void> {
    // Triggered over HTTP (POST /cron/transport-sweep) where the process sleeps; see INTERNAL_CRON.
    if (process.env['INTERNAL_CRON'] === 'false') return;
    const result = await this.sweep();
    this.logger.log(`Transport sweep: ${result.remindersSent} reminders, ${result.tasksCreated} tasks`);
  }

  async sweep(now = new Date()): Promise<TransportSweepResult> {
    const reminders = await this.sweepVehicleDates(now);
    const tasksCreated = await this.sweepPreTripInspections(now);
    return { remindersSent: reminders, tasksCreated };
  }

  private async sweepVehicleDates(now: Date): Promise<number> {
    const vehicles = await this.prisma.vehicle.findMany({ where: { status: { not: 'SOLD' } }, include: { careHome: { select: { homeManagerId: true } } } });
    let sent = 0;
    for (const vehicle of vehicles) {
      const dates: Array<{ label: string; date: Date | null; title: string }> = [
        { label: 'MOT', date: vehicle.motDue, title: 'A vehicle’s MOT needs attention' },
        { label: 'tax', date: vehicle.taxDue, title: 'A vehicle’s road tax needs attention' },
        { label: 'insurance', date: vehicle.insuranceExpiry, title: 'A vehicle’s insurance needs attention' },
        { label: 'service', date: vehicle.serviceDue, title: 'A vehicle is due a service' },
      ];
      for (const entry of dates) {
        if (!entry.date) continue;
        const milestone = reminderMilestone(daysUntil(entry.date, now));
        if (milestone === null) continue;
        const marker = `Reminder sent: ${entry.label} due ${isoDay(entry.date)} (${milestone === 0 ? 'on the day or past' : `${milestone} days`})`;
        if ((await this.prisma.activityEntry.count({ where: { organisationId: vehicle.organisationId, entityType: VEHICLE_ENTITY, entityId: vehicle.id, body: marker } })) > 0) continue;
        const editors = await this.access.usersWithPermission(vehicle.organisationId, 'transport:edit', vehicle.careHomeId);
        await this.notifications.notify(vehicle.organisationId, [...editors, ...(vehicle.careHome.homeManagerId ? [vehicle.careHome.homeManagerId] : [])], { type: 'transport.vehicle_due', title: entry.title, body: vehicle.reference, link: `/transport/detail/?id=${vehicle.id}` });
        await this.activity.add(null, vehicle.organisationId, VEHICLE_ENTITY, vehicle.id, marker, 'SYSTEM');
        sent++;
      }
    }
    return sent;
  }

  /** A confirmed trip today in a vehicle that has not been inspected today needs a pre-trip check. One task per trip. */
  private async sweepPreTripInspections(now: Date): Promise<number> {
    const today = startOfUtcDay(now);
    const trips = await this.prisma.transportBooking.findMany({ where: { status: 'CONFIRMED', vehicleId: { not: null }, departAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } } });
    let created = 0;
    for (const trip of trips) {
      const inspectedToday = await this.prisma.vehicleInspection.count({ where: { vehicleId: trip.vehicleId as string, inspectedAt: { gte: today } } });
      if (inspectedToday) continue;
      const existing = await this.prisma.task.count({ where: { organisationId: trip.organisationId, sourceType: TRANSPORT_BOOKING_ENTITY, sourceId: trip.id, type: 'TRANSPORT' } });
      if (existing) continue;
      await this.tasks.createRecord(trip.organisationId, { type: 'TRANSPORT', title: 'Pre-trip vehicle inspection', description: trip.reference, careHomeId: trip.careHomeId, assigneeId: trip.driverId ?? trip.requestedById, dueDate: trip.departAt, sourceType: TRANSPORT_BOOKING_ENTITY, sourceId: trip.id });
      created++;
    }
    return created;
  }
}
