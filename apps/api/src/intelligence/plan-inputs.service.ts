import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { WORKABLE_ACTION_STATUSES, type ImprovementPlanInput, type PermissionKey, type RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { PLAN_LOOKBACK_DAYS, PLAN_RECURRING_FINDING_MINIMUM, PLAN_THEME_LIMIT } from './constants/intelligence.constants';
import type { PlanEvidenceInputs } from './interfaces/intelligence.interfaces';

const DAY = 86_400_000;

/** The permission each plan input needs, so a plan can only be built from records the person may see. */
const INPUT_PERMISSIONS: Record<ImprovementPlanInput, PermissionKey> = {
  OVERDUE_ACTIONS: 'correctiveAction:view',
  RECURRING_FINDINGS: 'audit:view',
  COMPLIANCE_GAPS: 'compliance:view',
  INCIDENT_THEMES: 'incident:view',
  COMPLAINT_THEMES: 'complaint:view',
  INSIGHTS: 'insight:view',
};

export interface GatheredPlanInputs {
  inputs: PlanEvidenceInputs;
  insightIds: string[];
  /** Inputs left out because the person may not see them in the chosen scope. */
  skipped: ImprovementPlanInput[];
}

/**
 * Collects the figures a plan is written from. It reads counts, references and short category names only:
 * never resident names, safeguarding text or complaint narrative.
 */
@Injectable()
export class PlanInputsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async gather(user: RequestUser, requested: ImprovementPlanInput[], careHomeId: string | undefined, scopeLabel: string): Promise<GatheredPlanInputs> {
    const organisationId = user.organisationId as string;
    const inputs: PlanEvidenceInputs = { scopeLabel };
    const skipped: ImprovementPlanInput[] = [];
    let insightIds: string[] = [];
    const since = new Date(Date.now() - PLAN_LOOKBACK_DAYS * DAY);

    for (const input of new Set(requested)) {
      const homeIds = this.homesFor(user, INPUT_PERMISSIONS[input], careHomeId);
      if (!homeIds.length) { skipped.push(input); continue; }
      if (input === 'OVERDUE_ACTIONS') inputs.overdueActions = await this.overdueActions(organisationId, homeIds);
      if (input === 'RECURRING_FINDINGS') inputs.recurringFindings = await this.recurringFindings(organisationId, homeIds, since);
      if (input === 'COMPLIANCE_GAPS') inputs.complianceGaps = await this.complianceGaps(organisationId, homeIds);
      if (input === 'INCIDENT_THEMES') inputs.incidentThemes = await this.incidentThemes(organisationId, homeIds, since);
      if (input === 'COMPLAINT_THEMES') inputs.complaintThemes = await this.complaintThemes(organisationId, homeIds, since);
      if (input === 'INSIGHTS') {
        const found = await this.insights(organisationId, homeIds);
        inputs.insights = found.map((entry) => ({ title: entry.title, severity: entry.severity }));
        insightIds = found.map((entry) => entry.id);
      }
    }
    if (skipped.length === new Set(requested).size) throw new ForbiddenException('You do not have access to the records this plan would be built from.');
    return { inputs, insightIds, skipped };
  }

  /** Homes the person may see for a permission, narrowed to the chosen home when there is one. */
  private homesFor(user: RequestUser, key: PermissionKey, careHomeId?: string): string[] {
    const scope = this.access.scope(user, key);
    const visible = scope.all ? user.access.allHomeIds : scope.homeIds;
    return careHomeId ? visible.filter((id) => id === careHomeId) : visible;
  }

  private async overdueActions(organisationId: string, homeIds: string[]) {
    const today = startOfUtcDay();
    const open = { organisationId, careHomeId: { in: homeIds }, status: { in: [...WORKABLE_ACTION_STATUSES, 'SUBMITTED'] as never[] } };
    const [total, overdue, highPriority, late] = await Promise.all([
      this.prisma.correctiveAction.count({ where: open }),
      this.prisma.correctiveAction.count({ where: { ...open, dueDate: { lt: today } } }),
      this.prisma.correctiveAction.count({ where: { ...open, priority: { in: ['HIGH', 'CRITICAL'] as never[] } } }),
      this.prisma.correctiveAction.findMany({ where: { ...open, dueDate: { lt: today } }, orderBy: { dueDate: 'asc' }, take: 5, select: { reference: true } }),
    ]);
    return { total, overdue, highPriority, references: late.map((row) => row.reference) };
  }

  private async recurringFindings(organisationId: string, homeIds: string[], since: Date) {
    const groups = await this.prisma.auditFinding.groupBy({ by: ['questionId', 'careHomeId'], where: { organisationId, careHomeId: { in: homeIds }, createdAt: { gte: since } }, _count: { _all: true } });
    const byQuestion = new Map<string, { count: number; homes: Set<string> }>();
    for (const group of groups) {
      const entry = byQuestion.get(group.questionId) ?? { count: 0, homes: new Set<string>() };
      entry.count += group._count._all;
      entry.homes.add(group.careHomeId);
      byQuestion.set(group.questionId, entry);
    }
    const recurring = [...byQuestion].filter(([, entry]) => entry.count >= PLAN_RECURRING_FINDING_MINIMUM).sort((left, right) => right[1].count - left[1].count).slice(0, PLAN_THEME_LIMIT);
    const titles = await Promise.all(recurring.map(([questionId]) => this.prisma.auditFinding.findFirst({ where: { organisationId, questionId }, orderBy: { createdAt: 'desc' }, select: { title: true } })));
    return recurring.map(([, entry], index) => ({ title: (titles[index]?.title ?? 'Audit question').slice(0, 160), count: entry.count, homesAffected: entry.homes.size }));
  }

  private async complianceGaps(organisationId: string, homeIds: string[]) {
    const rows = await this.prisma.complianceAssignment.findMany({
      where: { organisationId, careHomeId: { in: homeIds }, status: { in: ['NON_COMPLIANT', 'PARTIALLY_COMPLIANT', 'NOT_ASSESSED'] as never[] } },
      select: { status: true, requirement: { select: { reference: true, category: { select: { name: true } } } } },
      take: 1000,
    });
    const categories = new Map<string, number>();
    for (const row of rows) categories.set(row.requirement.category.name, (categories.get(row.requirement.category.name) ?? 0) + 1);
    return {
      notCompliant: rows.filter((row) => row.status === 'NON_COMPLIANT').length,
      partiallyCompliant: rows.filter((row) => row.status === 'PARTIALLY_COMPLIANT').length,
      notAssessed: rows.filter((row) => row.status === 'NOT_ASSESSED').length,
      topCategories: [...categories].sort((left, right) => right[1] - left[1]).slice(0, 3).map(([name, count]) => ({ name, count })),
      references: [...new Set(rows.filter((row) => row.status === 'NON_COMPLIANT').map((row) => row.requirement.reference))].slice(0, 5),
    };
  }

  private async incidentThemes(organisationId: string, homeIds: string[], since: Date) {
    const groups = await this.prisma.incident.groupBy({ by: ['categoryId'], where: { organisationId, careHomeId: { in: homeIds }, reportedAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { categoryId: 'desc' } }, take: PLAN_THEME_LIMIT });
    const categories = await this.prisma.incidentCategory.findMany({ where: { organisationId, id: { in: groups.map((group) => group.categoryId) } }, select: { id: true, name: true } });
    const names = new Map(categories.map((category) => [category.id, category.name]));
    return groups.map((group) => ({ category: names.get(group.categoryId) ?? 'Other', count: group._count._all }));
  }

  private async complaintThemes(organisationId: string, homeIds: string[], since: Date) {
    const groups = await this.prisma.complaint.groupBy({ by: ['category'], where: { organisationId, careHomeId: { in: homeIds }, receivedAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { category: 'desc' } }, take: PLAN_THEME_LIMIT });
    return groups.map((group) => ({ category: group.category, count: group._count._all }));
  }

  /** Read defensively: the insights engine fills this table and may have nothing yet. */
  private async insights(organisationId: string, homeIds: string[]) {
    try {
      return await this.prisma.insight.findMany({
        where: { organisationId, status: { in: ['NEW', 'ACKNOWLEDGED'] }, OR: [{ careHomeId: null }, { careHomeId: { in: homeIds } }] },
        orderBy: { generatedAt: 'desc' },
        take: 5,
        select: { id: true, title: true, severity: true },
      });
    } catch {
      return [];
    }
  }
}
