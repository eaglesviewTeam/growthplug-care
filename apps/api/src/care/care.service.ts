import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ASSESSMENT_DEFINITIONS,
  OBSERVATION_TYPE_LABELS,
  VITAL_LABELS,
  hasPermission,
  type AssessmentType,
  type CarePlanDomain,
  type CareResidentRef,
  type CareStats,
  type Paginated,
  type ObservationSeries,
  type ObservationType,
  type RequestUser,
  type ResidentCareSummary,
  type RiskLevel,
  type VitalUnit,
} from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CareAssessmentsService } from './care-assessments.service';
import { CareOversightService } from './care-oversight.service';
import { CareResidentService } from './care-resident.service';
import { CareScopeService } from './care-scope.service';
import { CARED_FOR_RESIDENT_STATUSES, CARE_ACCESS_ACTIONS, IN_USE_PLAN_STATUSES, SUMMARY_OBSERVATION_DAYS } from './constants/care.constants';
import { ListCareResidentsDto } from './dto/care-oversight.dto';
import { PLAN_INCLUDE, RESIDENT_REF_INCLUDE, toAssessmentSummary, toObservationView, toPlanSummary, toResidentProfile, toResidentRef } from './helpers/care.mapper';

const DAY = 86_400_000;
const HIGH_LEVELS: RiskLevel[] = ['HIGH', 'CRITICAL'];

/** The clinical picture of one resident, and the counts the dashboards use. */
@Injectable()
export class CareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly residents: CareResidentService,
    private readonly assessments: CareAssessmentsService,
    private readonly oversight: CareOversightService,
    private readonly scope: CareScopeService,
  ) {}

  /** Counts for dashboards, limited to the homes passed in. Callers include this only for people who hold clinical:view. */
  stats(user: RequestUser, homeIds: string[]): Promise<CareStats> {
    return this.oversight.stats(user, homeIds);
  }

  statsForUser(user: RequestUser): Promise<CareStats> {
    const scope = this.access.scope(user, 'clinical:view');
    return this.stats(user, scope.all ? user.access.allHomeIds : scope.homeIds);
  }

  /** Residents the user can record care for, so frontline staff can pick who they are with. Needs clinical:create in the home. */
  async recordableResidents(user: RequestUser, query: ListCareResidentsDto): Promise<Paginated<CareResidentRef>> {
    const search = query.search?.trim();
    const where = {
      organisationId: user.organisationId,
      status: { in: [...CARED_FOR_RESIDENT_STATUSES] as never[] },
      ...this.access.homeFilter(user, 'clinical:create'),
      ...(await this.scope.residents(user)),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(search ? { OR: [{ firstName: { contains: search, mode: 'insensitive' as const } }, { lastName: { contains: search, mode: 'insensitive' as const } }, { reference: { contains: search, mode: 'insensitive' as const } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.resident.findMany({ where, include: RESIDENT_REF_INCLUDE, orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.resident.count({ where }),
    ]);
    return Pagination.of(rows.map(toResidentRef), total, query) as unknown as Paginated<CareResidentRef>;
  }

  async residentSummary(user: RequestUser, residentId: string): Promise<ResidentCareSummary> {
    const resident = await this.residents.require(user, residentId, 'clinical:view');
    const now = new Date();
    const since = new Date(now.getTime() - SUMMARY_OBSERVATION_DAYS * DAY);
    const [plans, latestAssessments, history, observations, flagged] = await Promise.all([
      this.prisma.carePlan.findMany({ where: { organisationId: user.organisationId, residentId }, include: PLAN_INCLUDE, orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }] }),
      this.assessments.latest({ organisationId: user.organisationId, residentId }),
      this.prisma.residentAssessment.findMany({ where: { organisationId: user.organisationId, residentId }, include: { resident: { include: { room: { select: { name: true } }, careHome: { select: { name: true } } } } }, orderBy: { assessedAt: 'desc' }, take: 40 }),
      this.prisma.careObservation.findMany({ where: { organisationId: user.organisationId, residentId, recordedAt: { gte: since } }, orderBy: { recordedAt: 'asc' }, take: 1500 }),
      this.prisma.careObservation.findMany({ where: { organisationId: user.organisationId, residentId, isFlagged: true, recordedAt: { gte: since } }, orderBy: { recordedAt: 'desc' }, take: 30 }),
    ]);
    const names = await this.residents.userNames([resident.keyWorkerId, ...plans.flatMap((plan) => [plan.authorId, plan.approvedById]), ...latestAssessments.map((row) => row.assessorId), ...history.map((row) => row.assessorId)]);
    const inUseDomains = new Set(plans.filter((plan) => (IN_USE_PLAN_STATUSES as string[]).includes(plan.status)).map((plan) => plan.domain));
    const domainsNeedingPlan = [
      ...new Set(
        latestAssessments
          .filter((row) => HIGH_LEVELS.includes(row.riskLevel as RiskLevel))
          .map((row) => ASSESSMENT_DEFINITIONS[row.type as AssessmentType].carePlanDomain)
          .filter((domain) => !inUseDomains.has(domain)),
      ),
    ] as CarePlanDomain[];

    await this.residents.log(user, residentId, CARE_ACCESS_ACTIONS.summaryViewed);
    return {
      resident: toResidentProfile(resident, resident.keyWorkerId ? names.get(resident.keyWorkerId) ?? null : null),
      plans: plans.map((plan) => toPlanSummary(plan, names, now)),
      latestAssessments: latestAssessments.map((row) => toAssessmentSummary(row, names, now)).sort((a, b) => a.typeLabel.localeCompare(b.typeLabel)),
      assessmentHistory: history.map((row) => toAssessmentSummary(row, names, now)),
      observations: this.series(observations),
      flagged: flagged.map(toObservationView),
      domainsNeedingPlan,
      permissions: { canRecord: hasPermission(user.access, 'clinical:create', resident.careHomeId), canAuthorPlans: hasPermission(user.access, 'clinical:edit', resident.careHomeId) },
    };
  }

  /** One series per kind of reading; vitals are split by unit so each has its own scale. */
  private series(rows: Array<{ type: string; categoryName?: string | null; unit: string | null; recordedAt: Date; valueNumber: number | null; valueSecondary: number | null; isFlagged: boolean }>): ObservationSeries[] {
    const grouped = new Map<string, ObservationSeries>();
    for (const row of rows) {
      if (row.valueNumber === null) continue;
      const key = row.type === 'VITALS' ? `VITALS:${row.unit}` : row.categoryName ? `CUSTOM:${row.categoryName}` : row.type;
      const label = row.type === 'VITALS' ? VITAL_LABELS[row.unit as VitalUnit] ?? 'Vital sign' : row.categoryName ?? OBSERVATION_TYPE_LABELS[row.type as ObservationType];
      const series = grouped.get(key) ?? { key, type: row.type as ObservationType, unit: row.unit, label, points: [] };
      series.points.push({ recordedAt: row.recordedAt.toISOString(), valueNumber: row.valueNumber, valueSecondary: row.valueSecondary, isFlagged: row.isFlagged });
      grouped.set(key, series);
    }
    return [...grouped.values()];
  }
}
