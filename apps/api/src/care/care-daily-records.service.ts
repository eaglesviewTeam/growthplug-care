import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser, StaffDailyRecord } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DailyRecordsQueryDto } from './dto/care-daily-records.dto';

const DAY_MS = 86_400_000;

/** For a day, what each member of staff recorded: the care activities they did, the residents they saw and the doses they gave. */
@Injectable()
export class CareDailyRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async forDay(user: RequestUser, query: DailyRecordsQueryDto): Promise<StaffDailyRecord[]> {
    const day = new Date(`${query.date}T00:00:00Z`);
    const scope = { ...scopeToOrganisation(user.organisationId as string, {}), ...this.access.homeFilter(user, 'clinical:view'), ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}) };
    const [logs, doses] = await Promise.all([
      this.prisma.careActivityLog.findMany({ where: { ...scope, careDate: day } as never, select: { recordedById: true, recordedByName: true, residentId: true, outcome: true, recordedAt: true }, take: 5000 }),
      this.prisma.medicationAdministration.findMany({ where: { ...scope, recordedAt: { gte: day, lt: new Date(day.getTime() + DAY_MS) } } as never, select: { recordedById: true, recordedByName: true, recordedAt: true }, take: 5000 }),
    ]);
    const rows = new Map<string, StaffDailyRecord & { seen: Set<string> }>();
    const row = (id: string, name: string) => {
      const current = rows.get(id) ?? { staffId: id, staffName: name, activitiesDone: 0, activitiesNotDone: 0, activitiesRefused: 0, residents: 0, dosesRecorded: 0, firstRecordedAt: null, lastRecordedAt: null, seen: new Set<string>() };
      rows.set(id, current);
      return current;
    };
    const touch = (entry: StaffDailyRecord, at: Date) => {
      const iso = at.toISOString();
      if (!entry.firstRecordedAt || iso < entry.firstRecordedAt) entry.firstRecordedAt = iso;
      if (!entry.lastRecordedAt || iso > entry.lastRecordedAt) entry.lastRecordedAt = iso;
    };
    for (const log of logs) {
      const entry = row(log.recordedById, log.recordedByName);
      if (log.outcome === 'DONE') entry.activitiesDone++;
      else if (log.outcome === 'REFUSED') entry.activitiesRefused++;
      else entry.activitiesNotDone++;
      entry.seen.add(log.residentId);
      touch(entry, log.recordedAt);
    }
    for (const dose of doses) {
      const entry = row(dose.recordedById, dose.recordedByName);
      entry.dosesRecorded++;
      touch(entry, dose.recordedAt);
    }
    return [...rows.values()].map(({ seen, ...rest }) => ({ ...rest, residents: seen.size })).sort((a, b) => a.staffName.localeCompare(b.staffName));
  }
}
