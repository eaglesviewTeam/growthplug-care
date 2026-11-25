import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import type { DashboardOverview, ManagementReportCatalogueItem, ManagementReportDraft, ManagementReportPeriod, RenderedReportPdf, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { AuditService } from '../audit/audit.service';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { DashboardService } from '../dashboard/dashboard.service';
import { IntelligenceAiService } from './ai/intelligence-ai.service';
import { DAILY_REPORT_CAP, PERIOD_LABELS } from './constants/intelligence.constants';
import { MANAGEMENT_REPORT_DEFINITIONS } from './constants/report.constants';
import type { DraftReportDto, RenderReportPdfDto } from './dto/intelligence.dto';
import type { PeriodActivity } from './interfaces/report.interfaces';
import { REPORT_SYSTEM_PROMPT, reportUserMessage } from './helpers/prompt.helper';
import { buildReportSections, canRunReport, reportDefinition, templateSummary } from './helpers/report-figures.helper';
import { mergeNarrative, templateReport, validateNarrative } from './helpers/report-narrative.helper';
import { renderReportPdf } from './helpers/report-pdf.helper';

const DAY = 86_400_000;
export const REPORT_AUDIT_ACTION = 'intelligence.report.drafted';

/** Period start: the earliest date that counts as "in the period". */
export function periodStart(period: ManagementReportPeriod, now = new Date()): Date {
  const today = startOfUtcDay(now);
  if (period === 'last-30-days') return new Date(today.getTime() - 30 * DAY);
  if (period === 'last-quarter') return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 3, today.getUTCDate()));
  return new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
}

/**
 * Drafts a management report from figures the server computes for the person's own access. The model only
 * words the narrative, never sees records, and every number it quotes is checked against the figures.
 */
@Injectable()
export class ManagementReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly dashboard: DashboardService,
    private readonly ai: IntelligenceAiService,
  ) {}

  catalogue(user: RequestUser): ManagementReportCatalogueItem[] {
    return MANAGEMENT_REPORT_DEFINITIONS.map((definition) => ({ key: definition.key, title: definition.title, description: definition.description, available: canRunReport(user, definition) }));
  }

  async remainingToday(user: RequestUser): Promise<number> {
    return Math.max(0, DAILY_REPORT_CAP - (await this.draftedToday(user)));
  }

  async draft(user: RequestUser, dto: DraftReportDto): Promise<ManagementReportDraft> {
    const definition = reportDefinition(dto.reportKey);
    if (!definition) throw new BadRequestException('Choose one of the listed reports.');
    if (!canRunReport(user, definition)) throw new HttpException('You do not have access to the figures this report uses.', HttpStatus.FORBIDDEN);
    const drafted = await this.draftedToday(user);
    if (drafted >= DAILY_REPORT_CAP) throw new HttpException(`You have reached today's limit of ${DAILY_REPORT_CAP} drafted reports. It resets at midnight UTC.`, HttpStatus.TOO_MANY_REQUESTS);
    if (dto.careHomeId && !(await this.prisma.careHome.findFirst({ where: scopeToOrganisation(user.organisationId, { id: dto.careHomeId }), select: { id: true } }))) throw new BadRequestException('That care home does not exist.');

    const period = dto.period as ManagementReportPeriod;
    const overview = await this.dashboard.overview(user, dto.careHomeId ? { careHomeId: dto.careHomeId } : {});
    const activity = await this.periodActivity(user, period, dto.careHomeId);
    const built = buildReportSections(definition, { overview, activity });
    const summary = templateSummary(built.sections, overview.scope.label);

    let sections = templateReport(built.sections, summary);
    let provider: ManagementReportDraft['provider'] = 'template';
    if (this.ai.enabled && built.sections.length) {
      const narrative = await this.ai.completeJson({
        system: REPORT_SYSTEM_PROMPT,
        user: reportUserMessage(built.sections.map((section) => ({ heading: section.heading, figures: section.figures.map((figure) => ({ label: figure.label, value: figure.value })) })), overview.scope.label, PERIOD_LABELS[period]),
        validate: validateNarrative,
      });
      const merged = mergeNarrative(built.sections, summary, narrative?.value ?? null, [PERIOD_LABELS[period], overview.scope.label]);
      if (merged.usedModel) { sections = merged.sections; provider = 'anthropic'; }
    }

    // The log keeps what was asked for, never the report text.
    await this.audit.record(user, { action: REPORT_AUDIT_ACTION, entityType: 'ManagementReport', careHomeId: dto.careHomeId ?? null, metadata: { reportKey: dto.reportKey, period, provider } });
    return {
      title: definition.title,
      period,
      scopeLabel: overview.scope.label,
      sections,
      references: built.references,
      provider,
      draft: true,
      generatedAt: new Date().toISOString(),
      remainingToday: Math.max(0, DAILY_REPORT_CAP - (drafted + 1)),
    };
  }

  /** Renders a draft the person already has. Nothing is stored and no model is called. */
  async pdf(user: RequestUser, dto: RenderReportPdfDto): Promise<RenderedReportPdf> {
    const organisation = await this.prisma.organisation.findFirst({ where: { id: user.organisationId as string }, select: { tradingName: true, legalName: true } });
    const buffer = await renderReportPdf({
      organisationName: organisation?.tradingName ?? organisation?.legalName ?? 'GrowthPlug Care',
      title: dto.title,
      scopeLabel: dto.scopeLabel,
      generatedAt: new Date(),
      sections: dto.sections.map((section) => ({ heading: section.heading, body: section.body, figures: section.figures.map((figure) => ({ label: figure.label, value: figure.value })) })),
      references: dto.references,
    });
    return { fileName: `${dto.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'management-report'}-draft.pdf`, contentBase64: buffer.toString('base64') };
  }

  private draftedToday(user: RequestUser): Promise<number> {
    return this.prisma.auditLog.count({ where: { organisationId: user.organisationId as string, actorId: user.id, action: REPORT_AUDIT_ACTION, createdAt: { gte: startOfUtcDay() } } });
  }

  /** Counts for the period, for each module only where the person may see it. */
  private async periodActivity(user: RequestUser, period: ManagementReportPeriod, careHomeId?: string): Promise<PeriodActivity> {
    const since = periodStart(period);
    const organisationId = user.organisationId as string;
    const homes = (key: Parameters<AccessService['scope']>[1]): string[] | null => {
      const scope = this.access.scope(user, key);
      const visible = scope.all ? user.access.allHomeIds : scope.homeIds;
      const narrowed = careHomeId ? visible.filter((id) => id === careHomeId) : visible;
      return narrowed.length ? narrowed : null;
    };
    const incidentHomes = homes('incident:view');
    const complaintHomes = homes('complaint:view');
    const actionHomes = homes('correctiveAction:view');
    const auditHomes = homes('audit:view');
    const [incidentsReported, complaintsReceived, actionsRaised, actionsClosed, auditsApproved] = await Promise.all([
      incidentHomes ? this.prisma.incident.count({ where: { organisationId, careHomeId: { in: incidentHomes }, reportedAt: { gte: since } } }) : null,
      complaintHomes ? this.prisma.complaint.count({ where: { organisationId, careHomeId: { in: complaintHomes }, receivedAt: { gte: since } } }) : null,
      actionHomes ? this.prisma.correctiveAction.count({ where: { organisationId, careHomeId: { in: actionHomes }, raisedAt: { gte: since } } }) : null,
      actionHomes ? this.prisma.correctiveAction.count({ where: { organisationId, careHomeId: { in: actionHomes }, closedAt: { gte: since } } }) : null,
      auditHomes ? this.prisma.audit.count({ where: { organisationId, careHomeId: { in: auditHomes }, status: 'APPROVED', approvedAt: { gte: since } } }) : null,
    ]);
    return { incidentsReported, complaintsReceived, actionsRaised, actionsClosed, auditsApproved };
  }
}

export type { DashboardOverview };
