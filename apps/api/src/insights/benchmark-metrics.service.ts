import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  BENCHMARK_METRICS,
  WORKABLE_ACTION_STATUSES,
  matchesAudience,
  trainingCompliancePercent,
  trainingStatus,
  type Audience,
  type BenchmarkMetricKey,
  type BenchmarkMetrics,
  type TrainingStatus,
} from '@growthplug-care/shared-types';
import { computeComplianceScore } from '../compliance/helpers/compliance-score.helper';
import { DAY_MS } from './constants/insight.constants';
import { incidentRate, occupiedBedDays } from './helpers/bed-days.helper';
import { groupBy } from './generators/generator.helpers';

/** Works out each home's benchmark measurements for a period, straight from the records. A measurement is null when there is nothing to measure. */
@Injectable()
export class BenchmarkMetricsService {
  private readonly logger = new Logger(BenchmarkMetricsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async compute(organisationId: string, homeIds: string[], periodStart: Date, periodEnd: Date): Promise<Map<string, BenchmarkMetrics>> {
    const blank = (): BenchmarkMetrics => Object.fromEntries(BENCHMARK_METRICS.map((key) => [key, null])) as BenchmarkMetrics;
    const result = new Map(homeIds.map((id) => [id, blank()]));
    const measurements: Array<[BenchmarkMetricKey, () => Promise<Map<string, number>>]> = [
      ['complianceScore', () => this.complianceScore(organisationId)],
      ['overdueActions', () => this.overdueActions(organisationId, periodEnd)],
      ['incidentRate', () => this.incidentRate(organisationId, homeIds, periodStart, periodEnd)],
      ['auditPassRate', () => this.auditPassRate(organisationId, periodEnd)],
      ['complaintCount', () => this.complaintCount(organisationId, periodStart, periodEnd)],
      ['trainingCompliance', () => this.trainingCompliance(organisationId, periodEnd)],
      ['acknowledgementCompletion', () => this.acknowledgementCompletion(organisationId)],
      ['maintenanceBacklog', () => this.maintenanceBacklog(organisationId, periodEnd)],
    ];
    for (const [key, measure] of measurements) {
      try {
        const values = await measure();
        for (const [homeId, metrics] of result) metrics[key] = values.get(homeId) ?? null;
      } catch (error) {
        this.logger.warn(`Benchmark metric ${key} could not be measured: ${(error as Error).message}`);
      }
    }
    return result;
  }

  private async complianceScore(organisationId: string): Promise<Map<string, number>> {
    const rows = await this.prisma.complianceAssignment.groupBy({ by: ['careHomeId', 'status'], where: { organisationId, deletedAt: null }, _count: { _all: true } });
    const out = new Map<string, number>();
    for (const [homeId, group] of groupBy(rows, (row) => row.careHomeId)) {
      const score = computeComplianceScore(Object.fromEntries(group.map((row) => [row.status, row._count._all])));
      if (score.applicable > 0) out.set(homeId, score.score);
    }
    return out;
  }

  /** Counted as at the end of the period; for a past period this reflects the records as they stand now. */
  private async overdueActions(organisationId: string, asOf: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.correctiveAction.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: asOf } }, _count: { _all: true } });
    return this.withZeroForHomesWithRecords(rows.map((row) => [row.careHomeId, row._count._all]), await this.homesWithActions(organisationId));
  }

  private async homesWithActions(organisationId: string): Promise<string[]> {
    return (await this.prisma.correctiveAction.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null } })).map((row) => row.careHomeId);
  }

  /** A home with records but nothing overdue scores 0, not "no data". */
  private withZeroForHomesWithRecords(counts: Array<[string, number]>, homesWithRecords: string[]): Map<string, number> {
    const out = new Map<string, number>(homesWithRecords.map((id) => [id, 0]));
    for (const [id, count] of counts) out.set(id, count);
    return out;
  }

  private async incidentRate(organisationId: string, homeIds: string[], start: Date, end: Date): Promise<Map<string, number>> {
    const [incidents, residents] = await Promise.all([
      this.prisma.incident.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, incidentAt: { gte: start, lte: end } }, _count: { _all: true } }),
      this.prisma.resident.findMany({ where: { organisationId, deletedAt: null, admissionDate: { not: null, lte: end }, OR: [{ dischargeDate: null }, { dischargeDate: { gte: start } }] }, select: { careHomeId: true, admissionDate: true, dischargeDate: true } }),
    ]);
    const counts = new Map(incidents.map((row) => [row.careHomeId, row._count._all]));
    const residentsByHome = groupBy(residents, (row) => row.careHomeId);
    const out = new Map<string, number>();
    for (const homeId of homeIds) {
      const bedDays = occupiedBedDays(residentsByHome.get(homeId) ?? [], start, end);
      out.set(homeId, incidentRate(counts.get(homeId) ?? 0, bedDays));
    }
    return out;
  }

  /** Approved audits due in the 90 days up to the period end: passes as a share of all. */
  private async auditPassRate(organisationId: string, end: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.audit.groupBy({ by: ['careHomeId', 'result'], where: { organisationId, deletedAt: null, status: 'APPROVED', dueDate: { gte: new Date(end.getTime() - 90 * DAY_MS), lte: end } }, _count: { _all: true } });
    const out = new Map<string, number>();
    for (const [homeId, group] of groupBy(rows, (row) => row.careHomeId)) {
      const total = group.reduce((sum, row) => sum + row._count._all, 0);
      const passed = group.filter((row) => row.result === 'PASS').reduce((sum, row) => sum + row._count._all, 0);
      if (total) out.set(homeId, Math.round((passed / total) * 100));
    }
    return out;
  }

  private async complaintCount(organisationId: string, start: Date, end: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.complaint.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, receivedAt: { gte: start, lte: end } }, _count: { _all: true } });
    const withRecords = (await this.prisma.complaint.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null } })).map((row) => row.careHomeId);
    return this.withZeroForHomesWithRecords(rows.map((row) => [row.careHomeId, row._count._all]), withRecords);
  }

  /** Required mandatory courses that are in date, across the people who work at the home. A course counts for a person when its audience includes them. */
  private async trainingCompliance(organisationId: string, asOf: Date): Promise<Map<string, number>> {
    const [courses, assignments] = await Promise.all([
      this.prisma.trainingCourse.findMany({ where: { organisationId, deletedAt: null, isActive: true, isMandatory: true }, select: { id: true, audience: true } }),
      this.prisma.userRoleAssignment.findMany({
        where: { organisationId, deletedAt: null, scopeType: 'CARE_HOME', careHomeId: { not: null }, user: { accountStatus: 'ACTIVE', deletedAt: null, employmentStatus: 'ACTIVE' } },
        select: { careHomeId: true, role: { select: { key: true } }, user: { select: { id: true, jobTitle: true, departmentId: true } } },
      }),
    ]);
    if (!courses.length || !assignments.length) return new Map();
    const userIds = [...new Set(assignments.map((row) => row.user.id))];
    const records = await this.prisma.trainingRecord.findMany({ where: { organisationId, userId: { in: userIds }, courseId: { in: courses.map((course) => course.id) } }, select: { userId: true, courseId: true, completedAt: true, expiresAt: true } });
    const recordsByPair = groupBy(records, (row) => `${row.userId}:${row.courseId}`);
    const people = new Map<string, { jobTitle: string | null; departmentId: string | null; roleKeys: Set<string>; homeIds: Set<string> }>();
    for (const row of assignments) {
      const person = people.get(row.user.id) ?? { jobTitle: row.user.jobTitle, departmentId: row.user.departmentId, roleKeys: new Set<string>(), homeIds: new Set<string>() };
      person.roleKeys.add(row.role.key);
      person.homeIds.add(row.careHomeId as string);
      people.set(row.user.id, person);
    }
    const statusesByHome = new Map<string, TrainingStatus[]>();
    for (const [userId, person] of people) {
      const subject = { jobTitle: person.jobTitle, departmentId: person.departmentId, roleKeys: [...person.roleKeys], careHomeIds: [...person.homeIds] };
      for (const course of courses) {
        if (!matchesAudience(course.audience as Audience, subject)) continue;
        const status = trainingStatus(recordsByPair.get(`${userId}:${course.id}`) ?? [], asOf);
        for (const homeId of person.homeIds) statusesByHome.set(homeId, [...(statusesByHome.get(homeId) ?? []), status]);
      }
    }
    return new Map([...statusesByHome].map(([homeId, statuses]) => [homeId, trainingCompliancePercent(statuses)]));
  }

  private async acknowledgementCompletion(organisationId: string): Promise<Map<string, number>> {
    const rows = await this.prisma.documentAcknowledgement.groupBy({ by: ['careHomeId', 'status'], where: { organisationId, careHomeId: { not: null }, status: { in: ['PENDING', 'ACKNOWLEDGED'] } }, _count: { _all: true } });
    const out = new Map<string, number>();
    for (const [homeId, group] of groupBy(rows, (row) => row.careHomeId as string)) {
      const total = group.reduce((sum, row) => sum + row._count._all, 0);
      const done = group.filter((row) => row.status === 'ACKNOWLEDGED').reduce((sum, row) => sum + row._count._all, 0);
      if (total) out.set(homeId, Math.round((done / total) * 100));
    }
    return out;
  }

  private async maintenanceBacklog(organisationId: string, asOf: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.workOrder.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null, status: { notIn: ['COMPLETED', 'VERIFIED', 'CANCELLED'] }, dueDate: { lt: asOf } }, _count: { _all: true } });
    const withRecords = (await this.prisma.workOrder.groupBy({ by: ['careHomeId'], where: { organisationId, deletedAt: null } })).map((row) => row.careHomeId);
    return this.withZeroForHomesWithRecords(rows.map((row) => [row.careHomeId, row._count._all]), withRecords);
  }
}
