import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { WORKABLE_ACTION_STATUSES, type GroupImprovement, type GroupOverdueAgeing, type GroupRecurringFailure, type GroupSeriesChart, type RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { AGEING_BUCKET_LABELS } from './constants/dashboard.constants';
import { bucketOverdue } from './helpers/ageing.helper';
import { reconstructComplianceTrend } from './helpers/compliance-trend.helper';
import { countByMonth } from './helpers/month.helper';
import { groupRecurringFindings } from './helpers/recurring-findings.helper';
import type { MonthWindow } from './interfaces/group-dashboard.interface';

interface HomeRef {
  id: string;
  name: string;
  regionId: string | null;
  regionName: string | null;
}

const toMonths = (windows: MonthWindow[]) => windows.map((window) => ({ key: window.key, label: window.label }));

/** The time-based and cross-record views on the group dashboard. Callers pass only homes the person may see for that module. */
@Injectable()
export class GroupInsightsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Compliance score at each month end, overall and for each region. */
  async complianceTrend(user: RequestUser, homes: HomeRef[], windows: MonthWindow[]): Promise<GroupSeriesChart> {
    const homeIds = homes.map((home) => home.id);
    const [assignments, reviews] = await Promise.all([
      this.prisma.complianceAssignment.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homeIds } }), select: { id: true, careHomeId: true, createdAt: true, status: true } }),
      this.prisma.complianceReview.findMany({
        where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homeIds }, approvalStatus: 'APPROVED', approvedAt: { not: null } }),
        select: { assignmentId: true, careHomeId: true, approvedAt: true, newStatus: true },
      }),
    ]);
    const trendAssignments = assignments.map((row) => ({ id: row.id, careHomeId: row.careHomeId, createdAt: row.createdAt, currentStatus: row.status }));
    const trendReviews = reviews.map((row) => ({ assignmentId: row.assignmentId, approvedAt: row.approvedAt as Date, newStatus: row.newStatus }));
    const series = [{ key: 'overall', label: 'All selected homes', values: reconstructComplianceTrend(trendAssignments, trendReviews, windows) }];
    const regions = new Map<string, { label: string; homeIds: Set<string> }>();
    for (const home of homes) {
      const entry = regions.get(home.regionId ?? 'none') ?? { label: home.regionName ?? 'No region', homeIds: new Set<string>() };
      entry.homeIds.add(home.id);
      regions.set(home.regionId ?? 'none', entry);
    }
    if (regions.size > 1) {
      for (const [key, region] of regions) {
        const inRegion = trendAssignments.filter((assignment) => region.homeIds.has(assignment.careHomeId));
        const ids = new Set(inRegion.map((assignment) => assignment.id));
        series.push({ key, label: region.label, values: reconstructComplianceTrend(inRegion, trendReviews.filter((review) => ids.has(review.assignmentId)), windows) });
      }
    }
    return { months: toMonths(windows), series };
  }

  /** Audit questions that failed repeatedly in the period, across audits and homes. */
  async recurringFailures(user: RequestUser, homes: HomeRef[], from: Date, to: Date): Promise<GroupRecurringFailure[]> {
    const findings = await this.prisma.auditFinding.findMany({
      where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homes.map((home) => home.id) }, createdAt: { gte: from, lte: to } }),
      select: { questionId: true, title: true, auditId: true, careHomeId: true, severity: true, createdAt: true },
    });
    return groupRecurringFindings(findings, new Map(homes.map((home) => [home.id, home.name])));
  }

  /** Open actions past their due date, by home and how long they have been overdue. */
  async overdueActions(user: RequestUser, homes: HomeRef[]): Promise<GroupOverdueAgeing> {
    const today = startOfUtcDay();
    const rows = await this.prisma.correctiveAction.findMany({
      where: scopeToOrganisation(user.organisationId, { careHomeId: { in: homes.map((home) => home.id) }, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: today } }),
      select: { careHomeId: true, dueDate: true },
    });
    const { totals, byHome } = bucketOverdue(rows, today);
    return {
      bucketLabels: [...AGEING_BUCKET_LABELS],
      total: totals.reduce((sum, count) => sum + count, 0),
      totals,
      byHome: homes
        .map((home) => {
          const buckets = byHome.get(home.id) ?? AGEING_BUCKET_LABELS.map(() => 0);
          return { careHomeId: home.id, careHomeName: home.name, total: buckets.reduce((sum, count) => sum + count, 0), buckets };
        })
        .filter((row) => row.total > 0)
        .sort((first, second) => second.total - first.total || first.careHomeName.localeCompare(second.careHomeName)),
    };
  }

  /** Incidents reported and complaints received each month. A kind is left out when the person cannot see it. */
  async incidentsAndComplaints(user: RequestUser, incidentHomeIds: string[] | null, complaintHomeIds: string[] | null, windows: MonthWindow[], from: Date, to: Date): Promise<GroupSeriesChart | null> {
    const series = [];
    if (incidentHomeIds) {
      const rows = await this.prisma.incident.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId: { in: incidentHomeIds }, reportedAt: { gte: from, lte: to } }), select: { reportedAt: true } });
      series.push({ key: 'incidents', label: 'Incidents reported', values: countByMonth(rows.map((row) => row.reportedAt), windows) });
    }
    if (complaintHomeIds) {
      const rows = await this.prisma.complaint.findMany({ where: scopeToOrganisation(user.organisationId, { careHomeId: { in: complaintHomeIds }, receivedAt: { gte: from, lte: to } }), select: { receivedAt: true } });
      series.push({ key: 'complaints', label: 'Complaints received', values: countByMonth(rows.map((row) => row.receivedAt), windows) });
    }
    return series.length ? { months: toMonths(windows), series } : null;
  }

  /** Corrective actions raised against closed each month, and the share closed. */
  async improvement(user: RequestUser, homeIds: string[], windows: MonthWindow[], from: Date, to: Date): Promise<GroupImprovement> {
    const where = scopeToOrganisation(user.organisationId, { careHomeId: { in: homeIds } });
    const [raised, closed, openNow] = await Promise.all([
      this.prisma.correctiveAction.findMany({ where: { ...where, raisedAt: { gte: from, lte: to } }, select: { raisedAt: true } }),
      this.prisma.correctiveAction.findMany({ where: { ...where, closedAt: { gte: from, lte: to } }, select: { closedAt: true } }),
      this.prisma.correctiveAction.count({ where: { ...where, status: { in: [...WORKABLE_ACTION_STATUSES, 'SUBMITTED'] as never[] } } }),
    ]);
    return {
      chart: {
        months: toMonths(windows),
        series: [
          { key: 'raised', label: 'Actions raised', values: countByMonth(raised.map((row) => row.raisedAt), windows) },
          { key: 'closed', label: 'Actions closed', values: countByMonth(closed.map((row) => row.closedAt), windows) },
        ],
      },
      raised: raised.length,
      closed: closed.length,
      closureRate: raised.length ? Math.round((closed.length / raised.length) * 100) : null,
      openNow,
    };
  }
}
