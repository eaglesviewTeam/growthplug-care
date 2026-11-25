import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { WORKABLE_ACTION_STATUSES, hasPermission, type AssistantReference, type RequestUser } from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { computeComplianceScore } from '../../compliance/helpers/compliance-score.helper';
import { DEFAULT_LOOKBACK_DAYS, DOCUMENT_EXCERPT_LENGTH, DOCUMENT_TEXT_LIMIT, MAX_LOOKBACK_DAYS, TOOL_ROW_LIMIT } from '../constants/assistant.constants';
import { canReadDocument } from '../helpers/document-access.helper';
import { excerptAround, extractKeywords } from '../helpers/keyword.helper';
import { wrapUntrusted } from '../helpers/prompt.helper';
import { buildReference, mergeReferences } from '../helpers/reference.helper';
import { visibleHomeIds } from '../helpers/visible-homes.helper';
import type { AssistantToolContext, AssistantToolOutcome, AssistantToolRunner } from '../interfaces/assistant.interfaces';
import { ASSISTANT_TOOL_DEFINITIONS } from './assistant-tool-definitions';

const PUBLISHED_STATUSES = ['PUBLISHED', 'REVIEW_DUE'] as never[];
const DAY_MS = 86_400_000;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const count = (value: unknown, fallback: number, max: number): number => {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
  return Math.min(Math.max(number, 1), max);
};

/**
 * The lookups the assistant may make. Each one runs with the requesting person's own access:
 * only the care homes where they hold the matching permission, only documents their library rules
 * allow, and never safeguarding data. Incidents and complaints are reported as counts only.
 */
@Injectable()
export class AssistantToolsService {
  constructor(private readonly prisma: PrismaService) {}

  forContext(context: AssistantToolContext): AssistantToolRunner {
    const collected: AssistantReference[] = [];
    return {
      definitions: ASSISTANT_TOOL_DEFINITIONS,
      collectedReferences: () => mergeReferences(collected),
      execute: async (name, input) => {
        const outcome = await this.dispatch(context, name, input);
        collected.push(...outcome.references);
        return outcome;
      },
    };
  }

  private async dispatch(context: AssistantToolContext, name: string, input: Record<string, unknown>): Promise<AssistantToolOutcome> {
    switch (name) {
      case 'searchDocuments': return this.searchDocuments(context, text(input['query']), count(input['limit'], 5, 10));
      case 'getDocument': return this.getDocument(context, text(input['reference']));
      case 'getComplianceRequirement': return this.getComplianceRequirement(context, text(input['query']));
      case 'getComplianceScore': return this.getComplianceScore(context);
      case 'listAuditFindings': return this.listAuditFindings(context, count(input['sinceDays'], DEFAULT_LOOKBACK_DAYS, MAX_LOOKBACK_DAYS), text(input['severity']));
      case 'getRecurringFindings': return this.getRecurringFindings(context, count(input['sinceDays'], 365, MAX_LOOKBACK_DAYS));
      case 'listOverdueActions': return this.listOverdueActions(context, count(input['limit'], TOOL_ROW_LIMIT, TOOL_ROW_LIMIT));
      case 'getIncidentSummary': return this.getIncidentSummary(context, count(input['sinceDays'], DEFAULT_LOOKBACK_DAYS, MAX_LOOKBACK_DAYS));
      default: return { data: { error: `Unknown tool "${name}".` }, references: [] };
    }
  }

  // ── documents ─────────────────────────────────────────────────────────────
  /** Published documents the person's library rules allow, newest version only. */
  private async readableDocuments(user: RequestUser, extraWhere: Record<string, unknown>, take: number) {
    const homeIds = visibleHomeIds(user.access, 'document:view');
    if (!hasPermission(user.access, 'document:view')) return [];
    const rows = await this.prisma.document.findMany({
      where: {
        organisationId: user.organisationId,
        status: { in: PUBLISHED_STATUSES },
        AND: [{ OR: [{ careHomeId: null }, { careHomeId: { in: homeIds } }] }, extraWhere],
      },
      include: { versions: { where: { status: { in: PUBLISHED_STATUSES } }, orderBy: { versionNumber: 'desc' }, take: 1 } },
      take,
    });
    return rows.filter((row) => row.versions.length > 0 && canReadDocument(user, row));
  }

  private async searchDocuments(context: AssistantToolContext, query: string, limit: number): Promise<AssistantToolOutcome> {
    const keywords = extractKeywords(query);
    const terms = keywords.length ? keywords : query ? [query.toLowerCase()] : [];
    if (!terms.length) return { data: { documents: [], note: 'Give some words to search for.' }, references: [] };
    const rows = await this.readableDocuments(context.user, {
      OR: terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { versions: { some: { status: { in: PUBLISHED_STATUSES }, extractedText: { contains: term, mode: 'insensitive' } } } },
      ]),
    }, 60);
    const scored = rows.map((row) => {
      const body = (row.versions[0]?.extractedText ?? '').toLowerCase();
      const heading = `${row.title} ${row.description ?? ''}`.toLowerCase();
      const score = terms.reduce((sum, term) => sum + (heading.includes(term) ? 3 : 0) + (body.includes(term) ? 1 : 0), 0);
      return { row, score };
    }).sort((left, right) => right.score - left.score).slice(0, limit);
    const references = scored.map(({ row }) => buildReference('DOCUMENT', row.id, row.reference, row.title));
    return {
      data: {
        documents: scored.map(({ row }) => ({
          reference: row.reference,
          title: row.title,
          kind: row.kind,
          version: row.versions[0]?.versionLabel,
          effectiveDate: row.versions[0]?.effectiveDate?.toISOString().slice(0, 10) ?? null,
          reviewDate: row.versions[0]?.reviewDate?.toISOString().slice(0, 10) ?? null,
          excerpt: wrapUntrusted(row.reference, excerptAround(row.versions[0]?.extractedText ?? row.description ?? '', terms, DOCUMENT_EXCERPT_LENGTH)),
        })),
        note: scored.length ? undefined : 'No published document the person can read matches those words.',
      },
      references,
    };
  }

  private async getDocument(context: AssistantToolContext, reference: string): Promise<AssistantToolOutcome> {
    if (!reference) return { data: { error: 'Give the document reference.' }, references: [] };
    const [row] = await this.readableDocuments(context.user, { reference: { equals: reference, mode: 'insensitive' } }, 1);
    // A document the person cannot read looks exactly like one that does not exist.
    if (!row) return { data: { error: 'No published document with that reference is available to this person.' }, references: [] };
    const version = row.versions[0];
    const body = version?.extractedText?.trim() ?? '';
    return {
      data: {
        reference: row.reference,
        title: row.title,
        kind: row.kind,
        version: version?.versionLabel,
        effectiveDate: version?.effectiveDate?.toISOString().slice(0, 10) ?? null,
        reviewDate: version?.reviewDate?.toISOString().slice(0, 10) ?? null,
        text: body ? wrapUntrusted(row.reference, body.slice(0, DOCUMENT_TEXT_LIMIT)) : null,
        truncated: body.length > DOCUMENT_TEXT_LIMIT,
        note: body ? undefined : 'The text of this file could not be read, so only its details are available.',
      },
      references: [buildReference('DOCUMENT', row.id, row.reference, row.title)],
    };
  }

  // ── compliance ────────────────────────────────────────────────────────────
  private async getComplianceRequirement(context: AssistantToolContext, query: string): Promise<AssistantToolOutcome> {
    const { user } = context;
    const homeIds = visibleHomeIds(user.access, 'compliance:view', context.careHomeId);
    if (!query || !homeIds.length) return { data: { error: 'No compliance requirements are available to this person.' }, references: [] };
    const requirement = await this.prisma.complianceRequirement.findFirst({
      where: { organisationId: user.organisationId, isActive: true, OR: [{ reference: { equals: query, mode: 'insensitive' } }, { title: { contains: query, mode: 'insensitive' } }] },
      include: { category: { select: { name: true } }, assignments: { where: { careHomeId: { in: homeIds } }, include: { careHome: { select: { name: true } } } } },
    });
    if (!requirement) return { data: { error: 'No requirement matches that reference or title.' }, references: [] };
    return {
      data: {
        reference: requirement.reference,
        title: requirement.title,
        category: requirement.category.name,
        source: requirement.source,
        sourceReference: requirement.sourceReference,
        frequency: requirement.frequency,
        riskLevel: requirement.riskLevel,
        description: requirement.description ? wrapUntrusted(requirement.reference, requirement.description) : null,
        evidenceRequired: requirement.evidenceRequired ? wrapUntrusted(requirement.reference, requirement.evidenceRequired) : null,
        homes: requirement.assignments.map((assignment) => ({
          careHome: assignment.careHome.name,
          status: assignment.status,
          lastReviewedAt: assignment.lastReviewedAt?.toISOString().slice(0, 10) ?? null,
          nextReviewDate: assignment.nextReviewDate?.toISOString().slice(0, 10) ?? null,
        })),
      },
      references: [buildReference('REQUIREMENT', requirement.id, requirement.reference, requirement.title)],
    };
  }

  private async getComplianceScore(context: AssistantToolContext): Promise<AssistantToolOutcome> {
    const homeIds = visibleHomeIds(context.user.access, 'compliance:view', context.careHomeId);
    if (!homeIds.length) return { data: { error: 'No compliance data is available to this person.' }, references: [] };
    const groups = await this.prisma.complianceAssignment.groupBy({ by: ['status'], where: { organisationId: context.user.organisationId, careHomeId: { in: homeIds } }, _count: true });
    const score = computeComplianceScore(Object.fromEntries(groups.map((group) => [group.status, group._count])));
    return { data: { careHomes: homeIds.length, ...score, how: 'Score is compliant requirements as a share of those that apply. Not assessed counts against it.' }, references: [buildReference('REGISTER', '/compliance/', 'Compliance register', 'Compliance register')] };
  }

  // ── audits ────────────────────────────────────────────────────────────────
  private findingsWhere(context: AssistantToolContext, sinceDays: number) {
    const homeIds = visibleHomeIds(context.user.access, 'audit:view', context.careHomeId);
    return { homeIds, where: { organisationId: context.user.organisationId, careHomeId: { in: homeIds }, createdAt: { gte: new Date(Date.now() - sinceDays * DAY_MS) } } };
  }

  private async listAuditFindings(context: AssistantToolContext, sinceDays: number, severity: string): Promise<AssistantToolOutcome> {
    const { homeIds, where } = this.findingsWhere(context, sinceDays);
    if (!homeIds.length) return { data: { error: 'No audit data is available to this person.' }, references: [] };
    const rows = await this.prisma.auditFinding.findMany({
      where: { ...where, ...(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity) ? { severity: severity as never } : {}) },
      include: { audit: { select: { id: true, reference: true, title: true, careHome: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: TOOL_ROW_LIMIT,
    });
    const total = await this.prisma.auditFinding.count({ where });
    return {
      data: {
        totalInPeriod: total,
        shown: rows.length,
        findings: rows.map((row) => ({ reference: row.reference, title: row.title, severity: row.severity, careHome: row.audit.careHome.name, audit: row.audit.reference, raised: row.createdAt.toISOString().slice(0, 10) })),
      },
      references: rows.map((row) => buildReference('AUDIT', row.audit.id, row.audit.reference, row.audit.title)),
    };
  }

  private async getRecurringFindings(context: AssistantToolContext, sinceDays: number): Promise<AssistantToolOutcome> {
    const { homeIds, where } = this.findingsWhere(context, sinceDays);
    if (!homeIds.length) return { data: { error: 'No audit data is available to this person.' }, references: [] };
    const rows = await this.prisma.auditFinding.findMany({
      where,
      select: { questionId: true, title: true, severity: true, careHomeId: true, createdAt: true, audit: { select: { id: true, reference: true, title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
    const groups = new Map<string, { title: string; severity: string; count: number; homes: Set<string>; latest: Date; audit: { id: string; reference: string; title: string } }>();
    for (const row of rows) {
      const group = groups.get(row.questionId);
      if (group) { group.count++; group.homes.add(row.careHomeId); } else groups.set(row.questionId, { title: row.title, severity: row.severity, count: 1, homes: new Set([row.careHomeId]), latest: row.createdAt, audit: row.audit });
    }
    const recurring = [...groups.values()].filter((group) => group.count > 1).sort((left, right) => right.count - left.count).slice(0, TOOL_ROW_LIMIT);
    return {
      data: { periodDays: sinceDays, recurring: recurring.map((group) => ({ title: group.title, severity: group.severity, timesRaised: group.count, careHomesAffected: group.homes.size, mostRecent: group.latest.toISOString().slice(0, 10), mostRecentAudit: group.audit.reference })) },
      references: recurring.map((group) => buildReference('AUDIT', group.audit.id, group.audit.reference, group.audit.title)),
    };
  }

  // ── actions and incidents ─────────────────────────────────────────────────
  private async listOverdueActions(context: AssistantToolContext, limit: number): Promise<AssistantToolOutcome> {
    const homeIds = visibleHomeIds(context.user.access, 'correctiveAction:view', context.careHomeId);
    if (!homeIds.length) return { data: { error: 'No corrective actions are available to this person.' }, references: [] };
    const today = startOfUtcDay(context.today);
    const where = { organisationId: context.user.organisationId, careHomeId: { in: homeIds }, status: { in: WORKABLE_ACTION_STATUSES as never[] }, dueDate: { lt: today } };
    const [rows, total] = await Promise.all([
      this.prisma.correctiveAction.findMany({ where, include: { careHome: { select: { name: true } } }, orderBy: { dueDate: 'asc' }, take: limit }),
      this.prisma.correctiveAction.count({ where }),
    ]);
    return {
      data: {
        totalOverdue: total,
        shown: rows.length,
        actions: rows.map((row) => ({ reference: row.reference, title: row.title, priority: row.priority, status: row.status, careHome: row.careHome.name, dueDate: row.dueDate.toISOString().slice(0, 10), daysOverdue: Math.floor((today.getTime() - row.dueDate.getTime()) / DAY_MS), hasOwner: !!row.ownerId })),
      },
      references: rows.map((row) => buildReference('ACTION', row.id, row.reference, row.title)),
    };
  }

  /** Counts only. No narrative, names or case detail leave this method. */
  private async getIncidentSummary(context: AssistantToolContext, sinceDays: number): Promise<AssistantToolOutcome> {
    const { user } = context;
    const since = new Date(Date.now() - sinceDays * DAY_MS);
    const incidentHomes = visibleHomeIds(user.access, 'incident:view', context.careHomeId);
    const complaintHomes = visibleHomeIds(user.access, 'complaint:view', context.careHomeId);
    if (!incidentHomes.length && !complaintHomes.length) return { data: { error: 'No incident or complaint data is available to this person.' }, references: [] };
    const incidentWhere = { organisationId: user.organisationId, careHomeId: { in: incidentHomes }, incidentAt: { gte: since } };
    const [byStatus, bySeverity, byCategory, complaintsByStatus] = await Promise.all([
      incidentHomes.length ? this.prisma.incident.groupBy({ by: ['status'], where: incidentWhere, _count: true }) : [],
      incidentHomes.length ? this.prisma.incident.groupBy({ by: ['severity'], where: incidentWhere, _count: true }) : [],
      incidentHomes.length ? this.prisma.incident.groupBy({ by: ['categoryId'], where: incidentWhere, _count: true }) : [],
      complaintHomes.length ? this.prisma.complaint.groupBy({ by: ['status'], where: { organisationId: user.organisationId, careHomeId: { in: complaintHomes }, receivedAt: { gte: since } }, _count: true }) : [],
    ]);
    const categories = byCategory.length ? await this.prisma.incidentCategory.findMany({ where: { id: { in: byCategory.map((group) => group.categoryId) } }, select: { id: true, name: true } }) : [];
    const names = new Map(categories.map((category) => [category.id, category.name]));
    const references: AssistantReference[] = [];
    if (incidentHomes.length) references.push(buildReference('REGISTER', '/incidents/', 'Incident register', 'Incident register'));
    if (complaintHomes.length) references.push(buildReference('REGISTER', '/complaints/', 'Complaints register', 'Complaints register'));
    return {
      data: {
        periodDays: sinceDays,
        incidents: incidentHomes.length ? { byStatus: Object.fromEntries(byStatus.map((group) => [group.status, group._count])), bySeverity: Object.fromEntries(bySeverity.map((group) => [group.severity, group._count])), byCategory: Object.fromEntries(byCategory.map((group) => [names.get(group.categoryId) ?? 'Other', group._count])) } : 'not available to this person',
        complaints: complaintHomes.length ? { byStatus: Object.fromEntries(complaintsByStatus.map((group) => [group.status, group._count])) } : 'not available to this person',
      },
      references,
    };
  }
}
