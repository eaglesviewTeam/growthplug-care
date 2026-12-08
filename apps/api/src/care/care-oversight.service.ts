import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ASSESSMENT_DEFINITIONS,
  OVERSIGHT_KINDS,
  type AssessmentType,
  type CareOversight,
  type CareOversightCounts,
  type CareOversightHome,
  type CareOversightItem,
  type CareStats,
  type OversightKind,
  type Paginated,
  type RequestUser,
  type RiskLevel,
} from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CareAssessmentsService } from './care-assessments.service';
import { CareScopeService } from './care-scope.service';
import { CARED_FOR_RESIDENT_STATUSES, IN_USE_PLAN_STATUSES, MAX_RESIDENTS_ASSESSED, OVERSIGHT_FLAG_DAYS, WEIGHT_LOSS_FLAG } from './constants/care.constants';
import { OversightItemsQueryDto, OversightQueryDto } from './dto/care-oversight.dto';
import { residentName } from './helpers/care.mapper';
import { repositioningGap, weightLossPercent, weightLossReason } from './helpers/observation.helper';

const DAY = 86_400_000;
const CARED_FOR = [...CARED_FOR_RESIDENT_STATUSES] as never[];
const IN_USE = [...IN_USE_PLAN_STATUSES] as never[];
const HIGH_LEVELS: RiskLevel[] = ['HIGH', 'CRITICAL'];
const RESIDENT_SELECT = { id: true, reference: true, firstName: true, lastName: true, careHomeId: true, room: { select: { name: true } }, careHome: { select: { name: true } } } as const;

interface HomeRef {
  id: string;
  name: string;
}

type ResidentRow = { id: string; reference: string; firstName: string; lastName: string; careHomeId: string; room: { name: string } | null; careHome: { name: string } };

const EMPTY_COUNTS: CareOversightCounts = { reviewsOverdue: 0, assessmentsOverdue: 0, flaggedObservations: 0, residentsWithoutPlan: 0, weightLoss: 0, highRiskOutstanding: 0, repositioningOverdue: 0, plansAwaitingApproval: 0 };

const COUNT_KEY: Record<OversightKind, keyof CareOversightCounts> = {
  REVIEWS_OVERDUE: 'reviewsOverdue',
  ASSESSMENTS_OVERDUE: 'assessmentsOverdue',
  FLAGGED_OBSERVATIONS: 'flaggedObservations',
  NO_ACTIVE_PLAN: 'residentsWithoutPlan',
  WEIGHT_LOSS: 'weightLoss',
  HIGH_RISK_OUTSTANDING: 'highRiskOutstanding',
  REPOSITIONING_OVERDUE: 'repositioningOverdue',
  PLANS_AWAITING_APPROVAL: 'plansAwaitingApproval',
};

const formatDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The clinical oversight view: what needs a clinical lead's attention across the homes they can see.
 * The lists are worked out from the records on request, never stored, so they cannot go stale.
 */
@Injectable()
export class CareOversightService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly auditLog: AuditService,
    private readonly assessments: CareAssessmentsService,
    private readonly scope: CareScopeService,
  ) {}

  // ── dashboard figures ─────────────────────────────────────────────────────
  async stats(user: RequestUser, homeIds: string[]): Promise<CareStats> {
    const today = startOfUtcDay();
    const base = { organisationId: user.organisationId, careHomeId: { in: homeIds } };
    const since = new Date(Date.now() - OVERSIGHT_FLAG_DAYS * DAY);
    const [activePlans, reviewsOverdue, latest, flagged, residentsWithoutPlan] = await Promise.all([
      this.prisma.carePlan.count({ where: { ...base, status: { in: IN_USE } } }),
      this.prisma.carePlan.count({ where: { ...base, status: { in: IN_USE }, reviewDate: { lt: today } } }),
      this.assessments.latest({ ...base, resident: { status: { in: CARED_FOR } } }),
      this.prisma.careObservation.findMany({ where: { ...base, isFlagged: true, recordedAt: { gte: since } }, distinct: ['residentId'], select: { residentId: true } }),
      this.prisma.resident.count({ where: { ...base, status: { in: CARED_FOR }, carePlans: { none: { status: { in: IN_USE } } } } }),
    ]);
    return { activePlans, reviewsOverdue, assessmentsOverdue: latest.filter((row) => row.nextDueAt && row.nextDueAt < today).length, flaggedObservations: flagged.length, residentsWithoutPlan };
  }

  /** Counts per home and in total. Reading it is recorded in the audit log; no resident is named here. */
  async overview(user: RequestUser, query: OversightQueryDto): Promise<CareOversight> {
    const homes = await this.visibleHomes(user, query.careHomeId);
    const lists = await this.collectAll(user.organisationId, homes);
    const residentCounts = await this.prisma.resident.groupBy({ by: ['careHomeId'], where: { organisationId: user.organisationId, careHomeId: { in: homes.map((home) => home.id) }, status: { in: CARED_FOR } }, _count: { _all: true } });
    const perHome: CareOversightHome[] = homes.map((home) => {
      const counts = { ...EMPTY_COUNTS };
      for (const kind of OVERSIGHT_KINDS) counts[COUNT_KEY[kind]] = lists[kind].filter((item) => item.careHomeId === home.id).length;
      return { careHomeId: home.id, careHomeName: home.name, residentCount: residentCounts.find((entry) => entry.careHomeId === home.id)?._count._all ?? 0, counts };
    });
    const totals = { ...EMPTY_COUNTS };
    for (const kind of OVERSIGHT_KINDS) totals[COUNT_KEY[kind]] = lists[kind].length;
    await this.auditLog.record(user, { action: 'care.oversight.viewed', entityType: 'CareOversight', metadata: { homes: homes.length } });
    return { generatedAt: new Date().toISOString(), scope: { label: homes.length === 1 ? homes[0].name : 'All my care homes', careHomeCount: homes.length }, totals, homes: perHome };
  }

  async items(user: RequestUser, query: OversightItemsQueryDto): Promise<Paginated<CareOversightItem>> {
    const homes = await this.visibleHomes(user, query.careHomeId);
    const all = await this.collect(query.kind as OversightKind, user.organisationId, homes);
    const search = query.search?.trim().toLowerCase();
    const filtered = search ? all.filter((item) => `${item.residentName} ${item.residentReference} ${item.detail}`.toLowerCase().includes(search)) : all;
    return Pagination.of(filtered.slice(query.skip, query.skip + query.limit), filtered.length, query) as unknown as Paginated<CareOversightItem>;
  }

  // ── the lists ─────────────────────────────────────────────────────────────
  private async collectAll(organisationId: string, homes: HomeRef[]): Promise<Record<OversightKind, CareOversightItem[]>> {
    const entries = await Promise.all(OVERSIGHT_KINDS.map(async (kind) => [kind, await this.collect(kind, organisationId, homes)] as const));
    return Object.fromEntries(entries) as Record<OversightKind, CareOversightItem[]>;
  }

  private collect(kind: OversightKind, organisationId: string, homes: HomeRef[]): Promise<CareOversightItem[]> {
    const homeIds = homes.map((home) => home.id);
    switch (kind) {
      case 'REVIEWS_OVERDUE': return this.reviewsOverdue(organisationId, homeIds);
      case 'ASSESSMENTS_OVERDUE': return this.assessmentsOverdue(organisationId, homeIds);
      case 'FLAGGED_OBSERVATIONS': return this.flaggedObservations(organisationId, homeIds);
      case 'NO_ACTIVE_PLAN': return this.withoutPlan(organisationId, homeIds);
      case 'WEIGHT_LOSS': return this.weightLoss(organisationId, homeIds);
      case 'HIGH_RISK_OUTSTANDING': return this.highRiskOutstanding(organisationId, homeIds);
      case 'REPOSITIONING_OVERDUE': return this.repositioningOverdue(organisationId, homeIds);
      default: return this.plansAwaitingApproval(organisationId, homeIds);
    }
  }

  private async reviewsOverdue(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const plans = await this.prisma.carePlan.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, status: { in: IN_USE }, reviewDate: { lt: startOfUtcDay() }, resident: { status: { in: CARED_FOR } } },
      include: { resident: { select: RESIDENT_SELECT } },
      orderBy: { reviewDate: 'asc' },
      take: MAX_RESIDENTS_ASSESSED,
    });
    return plans.map((plan) => this.item(plan.resident, `The review of the "${plan.domain}" plan was due on ${formatDate(plan.reviewDate as Date)}.`, { reference: plan.reference, dueDate: plan.reviewDate, link: `/care/plans/detail/?id=${plan.id}` }));
  }

  private async assessmentsOverdue(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const today = startOfUtcDay();
    const latest = await this.assessments.latest({ organisationId, careHomeId: { in: homeIds }, resident: { status: { in: CARED_FOR } } });
    return latest
      .filter((row) => row.nextDueAt && row.nextDueAt < today)
      .sort((a, b) => (a.nextDueAt as Date).getTime() - (b.nextDueAt as Date).getTime())
      .map((row) => this.item(row.resident, `${ASSESSMENT_DEFINITIONS[row.type as AssessmentType].label} was due on ${formatDate(row.nextDueAt as Date)}.`, { dueDate: row.nextDueAt, riskLevel: row.riskLevel as RiskLevel | null }));
  }

  private async flaggedObservations(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const since = new Date(Date.now() - OVERSIGHT_FLAG_DAYS * DAY);
    const rows = await this.prisma.careObservation.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, isFlagged: true, recordedAt: { gte: since }, resident: { status: { in: CARED_FOR } } },
      include: { resident: { select: RESIDENT_SELECT } },
      orderBy: { recordedAt: 'desc' },
      take: MAX_RESIDENTS_ASSESSED,
    });
    const byResident = new Map<string, { latest: (typeof rows)[number]; count: number }>();
    for (const row of rows) {
      const found = byResident.get(row.residentId);
      byResident.set(row.residentId, found ? { latest: found.latest, count: found.count + 1 } : { latest: row, count: 1 });
    }
    return [...byResident.values()].map(({ latest, count }) => this.item(latest.resident, `${latest.flagReason ?? 'Flagged reading'}${count > 1 ? ` (${count} flagged readings this week)` : ''}`, { dueDate: latest.recordedAt }));
  }

  private async withoutPlan(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const residents = await this.prisma.resident.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, status: { in: CARED_FOR }, carePlans: { none: { status: { in: IN_USE } } } },
      select: RESIDENT_SELECT,
      orderBy: { lastName: 'asc' },
      take: MAX_RESIDENTS_ASSESSED,
    });
    return residents.map((resident) => this.item(resident, 'No care plan is in use.'));
  }

  private async weightLoss(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const since = new Date(Date.now() - WEIGHT_LOSS_FLAG.sixMonthDays * DAY);
    const rows = await this.prisma.careObservation.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, type: 'WEIGHT', valueNumber: { not: null }, recordedAt: { gte: since }, resident: { status: { in: CARED_FOR } } },
      include: { resident: { select: RESIDENT_SELECT } },
      orderBy: { recordedAt: 'desc' },
      take: MAX_RESIDENTS_ASSESSED * 6,
    });
    const grouped = new Map<string, typeof rows>();
    for (const row of rows) grouped.set(row.residentId, [...(grouped.get(row.residentId) ?? []), row]);
    const items: CareOversightItem[] = [];
    for (const readings of grouped.values()) {
      const [latest, ...earlier] = readings;
      const reason = weightLossReason(weightLossPercent({ value: latest.valueNumber as number, at: latest.recordedAt }, earlier.map((row) => ({ value: row.valueNumber as number, at: row.recordedAt }))));
      if (reason) items.push(this.item(latest.resident, reason, { dueDate: latest.recordedAt }));
    }
    return items;
  }

  /** A high or critical result whose matching care plan domain has no plan in use. */
  private async highRiskOutstanding(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const latest = (await this.assessments.latest({ organisationId, careHomeId: { in: homeIds }, resident: { status: { in: CARED_FOR } } })).filter((row) => HIGH_LEVELS.includes(row.riskLevel as RiskLevel));
    if (!latest.length) return [];
    const plans = await this.prisma.carePlan.findMany({ where: { organisationId, residentId: { in: [...new Set(latest.map((row) => row.residentId))] }, status: { in: IN_USE } }, select: { residentId: true, domain: true } });
    const covered = new Set(plans.map((plan) => `${plan.residentId}|${plan.domain}`));
    return latest
      .filter((row) => !covered.has(`${row.residentId}|${ASSESSMENT_DEFINITIONS[row.type as AssessmentType].carePlanDomain}`))
      .map((row) => {
        const definition = ASSESSMENT_DEFINITIONS[row.type as AssessmentType];
        return this.item(row.resident, `${definition.label} came out ${String(row.riskLevel).toLowerCase()} and there is no "${definition.carePlanDomain}" care plan in use.`, { riskLevel: row.riskLevel as RiskLevel });
      });
  }

  /** Residents at high pressure ulcer risk who have not been moved within the interval. */
  private async repositioningOverdue(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const latest = (await this.assessments.latest({ organisationId, careHomeId: { in: homeIds }, type: 'PRESSURE_ULCER', resident: { status: { in: CARED_FOR } } })).filter((row) => HIGH_LEVELS.includes(row.riskLevel as RiskLevel));
    if (!latest.length) return [];
    const last = await this.prisma.careObservation.groupBy({ by: ['residentId'], where: { organisationId, residentId: { in: latest.map((row) => row.residentId) }, type: 'REPOSITIONING' }, _max: { recordedAt: true } });
    const lastByResident = new Map(last.map((entry) => [entry.residentId, entry._max.recordedAt]));
    const now = new Date();
    const items: CareOversightItem[] = [];
    for (const row of latest) {
      const gap = repositioningGap(lastByResident.get(row.residentId) ?? null, now);
      if (gap.overdue) items.push(this.item(row.resident, gap.hours === null ? 'No repositioning has been recorded.' : `Last repositioned ${gap.hours} hours ago.`, { riskLevel: row.riskLevel as RiskLevel }));
    }
    return items;
  }

  private async plansAwaitingApproval(organisationId: string, homeIds: string[]): Promise<CareOversightItem[]> {
    const plans = await this.prisma.carePlan.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, status: 'DRAFT', resident: { status: { in: CARED_FOR } } },
      include: { resident: { select: RESIDENT_SELECT } },
      orderBy: { updatedAt: 'asc' },
      take: MAX_RESIDENTS_ASSESSED,
    });
    return plans.map((plan) => this.item(plan.resident, `The "${plan.domain}" plan (version ${plan.versionNumber}) is waiting for approval.`, { reference: plan.reference, link: `/care/plans/detail/?id=${plan.id}` }));
  }

  // ── helpers ───────────────────────────────────────────────────────────────
  private item(resident: ResidentRow, detail: string, extra: { reference?: string; dueDate?: Date | null; riskLevel?: RiskLevel | null; link?: string } = {}): CareOversightItem {
    return {
      residentId: resident.id,
      residentReference: resident.reference,
      residentName: residentName(resident),
      careHomeId: resident.careHomeId,
      careHomeName: resident.careHome.name,
      roomName: resident.room?.name ?? null,
      detail,
      reference: extra.reference ?? null,
      dueDate: extra.dueDate?.toISOString() ?? null,
      riskLevel: extra.riskLevel ?? null,
      link: extra.link ?? `/care/residents/detail/?id=${resident.id}`,
    };
  }

  /** Homes the user may see clinical records in, optionally narrowed to one. */
  private async visibleHomes(user: RequestUser, careHomeId?: string): Promise<HomeRef[]> {
    const scope = this.access.scope(user, 'clinical:view');
    // Oversight is for those who manage care: homes where the person only delivers it are left out.
    const restricted = new Set(this.scope.restrictedHomes(user));
    const homes = await this.prisma.careHome.findMany({
      where: { organisationId: user.organisationId, operatingStatus: { not: 'CLOSED' }, ...(scope.all ? {} : { id: { in: scope.homeIds } }), ...(careHomeId ? { id: careHomeId } : {}) },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return homes.filter((home) => !restricted.has(home.id));
  }
}
