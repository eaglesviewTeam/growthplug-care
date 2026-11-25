import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { RequestUser, TransportStats } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { DAY_MS, DOCUMENT_DUE_SOON_DAYS, INSPECTION_INTERVAL_DAYS } from './constants/transport.constants';

/** Counts for the dashboard, limited to homes the user may see. */
@Injectable()
export class TransportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async stats(user: RequestUser, homeIds: string[]): Promise<TransportStats> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const tomorrow = new Date(today.getTime() + DAY_MS);
    const week = new Date(now.getTime() + 7 * DAY_MS);
    const soon = new Date(today.getTime() + (DOCUMENT_DUE_SOON_DAYS + 1) * DAY_MS);
    const visible = { organisationId: user.organisationId, ...this.access.homeFilter(user, 'transport:view'), careHomeId: { in: homeIds } };
    const inService = { ...visible, status: 'IN_SERVICE' as never };
    const dates = ['motDue', 'taxDue', 'insuranceExpiry'] as const;
    const [vehiclesInService, complianceIssues, bookingsToday, upcomingBookings, inspectionsOverdue] = await Promise.all([
      this.prisma.vehicle.count({ where: inService }),
      // Anything expired, close to expiring, or with no date recorded needs attention.
      this.prisma.vehicle.count({ where: { ...inService, OR: dates.flatMap((field) => [{ [field]: null }, { [field]: { lt: soon } }]) } }),
      this.prisma.transportBooking.count({ where: { ...visible, status: { in: ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'] }, departAt: { gte: today, lt: tomorrow } } }),
      this.prisma.transportBooking.count({ where: { ...visible, status: { in: ['REQUESTED', 'CONFIRMED'] }, departAt: { gte: now, lt: week } } }),
      this.prisma.vehicle.count({ where: { ...inService, inspections: { none: { inspectedAt: { gte: new Date(now.getTime() - INSPECTION_INTERVAL_DAYS * DAY_MS) } } } } }),
    ]);
    return { vehiclesInService, complianceIssues, bookingsToday, upcomingBookings, inspectionsOverdue };
  }
}
