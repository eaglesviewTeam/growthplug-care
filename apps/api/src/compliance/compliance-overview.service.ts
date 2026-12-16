import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ACTION_SOURCE_GROUPS,
  ATTENTION_DUE_SOON_DAYS,
  MOCK_INSPECTION_CATEGORIES,
  WORKABLE_ACTION_STATUSES,
  type AttentionItem,
  type ComplianceOverviewSummary,
  type CqcRating,
  type PermissionKey,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AccessService } from '../access/access.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { OPEN_COMPLAINT_STATUSES } from '../complaints/constants/complaint.constants';
import { OPEN_INCIDENT_STATUSES } from '../incidents/constants/incident.constants';
import { CONDUCTABLE_STATUSES, OPEN_AUDIT_STATUSES } from '../audits/constants/audit.constants';
import type { ScoreQueryDto } from './dto/compliance.dto';

const DAY_MS = 86_400_000;
const ATTENTION_LIMIT = 8;
const AWAITING_APPROVAL = ['PENDING_REVIEW', 'PENDING_APPROVAL'];

/**
 * The numbers behind the Compliance overview tiles, in one request. Each tile is counted with the same visibility rules
 * as its own list, so the overview never shows a number the person could not open.
 */
@Injectable()
export class ComplianceOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async summary(user: RequestUser, query: ScoreQueryDto): Promise<ComplianceOverviewSummary> {
    const today = startOfUtcDay();
    const soon = new Date(today.getTime() + ATTENTION_DUE_SOON_DAYS * DAY_MS);
    const home = query.careHomeId ? { careHomeId: query.careHomeId } : {};
    const [inspections, audits, actions, feedback, attention] = await Promise.all([
      this.inspections(user, home),
      this.audits(user, home, today),
      this.actions(user, home, today),
      this.feedback(user, home),
      this.attention(user, home, soon),
    ]);
    return { inspections, audits, actions, feedback, needsAttention: attention };
  }

  private canSee(user: RequestUser, key: PermissionKey): boolean {
    const scope = this.access.scope(user, key);
    return scope.all || scope.homeIds.length > 0;
  }

  /** The same rules as each list: the person's homes, plus records they are named on. */
  private scoped(user: RequestUser, key: PermissionKey, people: Array<Record<string, string>> = []) {
    const scope = this.access.scope(user, key);
    return { ...scopeToOrganisation(user.organisationId), ...(scope.all ? {} : { OR: [{ careHomeId: { in: scope.homeIds } }, ...people] }) };
  }

  private async inspections(user: RequestUser, home: object): Promise<ComplianceOverviewSummary['inspections']> {
    if (!this.canSee(user, 'compliance:view')) return null;
    const where = { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'), ...home };
    const now = new Date();
    const quarterStart = new Date(Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1));
    const mock = { category: { in: [...MOCK_INSPECTION_CATEGORIES] as never[] } };
    const [mockThisQuarter, inProgress, awaitingApproval, latest] = await Promise.all([
      this.prisma.cqcAssessment.count({ where: { ...where, ...mock, createdAt: { gte: quarterStart } } }),
      this.prisma.cqcAssessment.count({ where: { ...where, ...mock, status: { in: ['DRAFT', 'IN_PROGRESS', 'RETURNED'] as never[] } } }),
      this.prisma.cqcAssessment.count({ where: { ...where, status: { in: AWAITING_APPROVAL as never[] } } }),
      this.prisma.inspectionOutcome.findFirst({ where: { ...where, deletedAt: null, archivedAt: null }, orderBy: { inspectedAt: 'desc' }, select: { overallRating: true, inspectedAt: true, careHomeId: true } }),
    ]);
    const latestHome = latest ? await this.prisma.careHome.findFirst({ where: { id: latest.careHomeId }, select: { name: true } }) : null;
    return {
      mockThisQuarter, inProgress, awaitingApproval,
      latestOfficial: latest ? { rating: latest.overallRating as CqcRating, inspectedAt: latest.inspectedAt.toISOString(), careHomeName: latestHome?.name ?? '' } : null,
    };
  }

  private async audits(user: RequestUser, home: object, today: Date): Promise<ComplianceOverviewSummary['audits']> {
    if (!this.canSee(user, 'audit:view')) return null;
    const outstanding = { ...this.scoped(user, 'audit:view', [{ auditorId: user.id }, { leadId: user.id }]), ...home, status: { in: [...OPEN_AUDIT_STATUSES] as never[] } };
    const [count, overdue, internal, external] = await Promise.all([
      this.prisma.audit.count({ where: outstanding }),
      this.prisma.audit.count({ where: { ...outstanding, status: { in: [...CONDUCTABLE_STATUSES] as never[] }, dueDate: { lt: today } } }),
      this.prisma.audit.count({ where: { ...outstanding, auditType: 'INTERNAL' } }),
      this.prisma.audit.count({ where: { ...outstanding, auditType: 'EXTERNAL' } }),
    ]);
    return { outstanding: count, overdue, internal, external };
  }

  private async actions(user: RequestUser, home: object, today: Date): Promise<ComplianceOverviewSummary['actions']> {
    if (!this.canSee(user, 'correctiveAction:view')) return null;
    const open = { ...this.scoped(user, 'correctiveAction:view', [{ ownerId: user.id }, { managerId: user.id }]), ...home, status: { in: [...WORKABLE_ACTION_STATUSES, 'SUBMITTED'] as never[] } };
    const inGroup = (group: keyof typeof ACTION_SOURCE_GROUPS) => this.prisma.correctiveAction.count({ where: { ...open, sourceType: { in: ACTION_SOURCE_GROUPS[group] as never[] } } });
    const [count, overdue, inspection, audit, feedback] = await Promise.all([
      this.prisma.correctiveAction.count({ where: open }),
      this.prisma.correctiveAction.count({ where: { ...open, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: today } } }),
      inGroup('INSPECTION'), inGroup('AUDIT'), inGroup('FEEDBACK'),
    ]);
    return { open: count, overdue, inspection, audit, feedback };
  }

  private async feedback(user: RequestUser, home: object): Promise<ComplianceOverviewSummary['feedback']> {
    const complaints = this.canSee(user, 'complaint:view');
    const incidents = this.canSee(user, 'incident:view');
    if (!complaints && !incidents) return null;
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const complaintScope = { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'complaint:view', 'careHomeId'), ...home };
    const [openComplaints, complimentsThisMonth, openIncidents] = await Promise.all([
      complaints ? this.prisma.complaint.count({ where: { ...complaintScope, status: { in: [...OPEN_COMPLAINT_STATUSES] as never[] } } }) : 0,
      complaints ? this.prisma.compliment.count({ where: { ...complaintScope, receivedAt: { gte: monthStart } } }) : 0,
      incidents ? this.prisma.incident.count({ where: { ...this.scoped(user, 'incident:view', [{ investigatorId: user.id }]), ...home, status: { in: [...OPEN_INCIDENT_STATUSES] as never[] } } }) : 0,
    ]);
    return { openComplaints, complimentsThisMonth, openIncidents };
  }

  /** Overdue and soon-due actions and audits, and inspections waiting for approval, soonest first. */
  private async attention(user: RequestUser, home: object, soon: Date): Promise<AttentionItem[]> {
    const today = startOfUtcDay();
    const [actions, audits, approvals] = await Promise.all([
      this.canSee(user, 'correctiveAction:view')
        ? this.prisma.correctiveAction.findMany({ where: { ...this.scoped(user, 'correctiveAction:view', [{ ownerId: user.id }, { managerId: user.id }]), ...home, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: soon } }, orderBy: { dueDate: 'asc' }, take: ATTENTION_LIMIT, select: { id: true, reference: true, title: true, dueDate: true, careHomeId: true } })
        : [],
      this.canSee(user, 'audit:view')
        ? this.prisma.audit.findMany({ where: { ...this.scoped(user, 'audit:view', [{ auditorId: user.id }, { leadId: user.id }]), ...home, status: { in: [...CONDUCTABLE_STATUSES] as never[] }, dueDate: { lt: soon } }, orderBy: { dueDate: 'asc' }, take: ATTENTION_LIMIT, select: { id: true, reference: true, title: true, dueDate: true, careHomeId: true } })
        : [],
      this.canSee(user, 'compliance:view')
        ? this.prisma.cqcAssessment.findMany({ where: { ...scopeToOrganisation(user.organisationId), ...this.access.homeFilter(user, 'compliance:view', 'careHomeId'), ...home, status: { in: AWAITING_APPROVAL as never[] } }, orderBy: { updatedAt: 'asc' }, take: ATTENTION_LIMIT, select: { id: true, reference: true, name: true, careHomeId: true } })
        : [],
    ]);
    const homes = await this.prisma.careHome.findMany({ where: { id: { in: [...actions, ...audits, ...approvals].map((row) => row.careHomeId ?? '') } }, select: { id: true, name: true } });
    const homeName = (id: string | null) => homes.find((entry) => entry.id === id)?.name ?? null;
    const dated = (source: AttentionItem['source']) => (row: { id: string; reference: string; title: string; dueDate: Date; careHomeId: string | null }): AttentionItem => ({
      id: row.id, reference: row.reference, title: row.title, source, dueDate: row.dueDate.toISOString(), state: row.dueDate < today ? 'OVERDUE' : 'DUE_SOON', careHomeName: homeName(row.careHomeId),
    });
    const due = [...actions.map(dated('ACTION')), ...audits.map(dated('AUDIT'))].sort((first, second) => (first.dueDate ?? '').localeCompare(second.dueDate ?? ''));
    const pending = approvals.map((row): AttentionItem => ({ id: row.id, reference: row.reference, title: row.name, source: 'APPROVAL', dueDate: null, state: 'PENDING', careHomeName: homeName(row.careHomeId) }));
    return [...due, ...pending].slice(0, ATTENTION_LIMIT);
  }
}
