import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  REPORT_EXPORT_ROW_CAP,
  homeScopeFor,
  type ReportDefinitionView,
  type ReportExportFormat,
  type ReportFilters,
  type ReportKey,
  type ReportResult,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { startOfUtcDay } from '@growthplug-care/shared-utils';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { EXPORT_CONTENT_TYPES, REPORT_AUDIT_ACTION, REPORT_ENTITY, TRUNCATION_NOTE } from './constants/report.constants';
import { createReportRegistry } from './definitions';
import type { ExportReportDto, RunReportDto } from './dto/report.dto';
import { toCsv } from './helpers/csv.helper';
import { renderReportPdf } from './helpers/pdf.helper';
import { cleanFilters, dateRangeOf, selectHomes } from './helpers/report-filters.helper';
import { buildWorkbook } from './helpers/xlsx.helper';
import type { ReportContext, ReportDefinition, ReportHome } from './interfaces/report-definition.interface';

export interface ExportedReport {
  fileName: string;
  contentType: string;
  content: Buffer;
}

/** Runs the report catalogue for the signed-in user, always limited to the homes they may see. */
@Injectable()
export class ReportsService {
  private readonly registry: Map<ReportKey, ReportDefinition>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {
    this.registry = createReportRegistry(prisma);
  }

  /** The reports this person can run: those whose underlying permission they hold in at least one home. */
  catalogue(user: RequestUser): ReportDefinitionView[] {
    return [...this.registry.values()]
      .filter((definition) => this.canRun(user, definition))
      .map(({ key, title, description, group, filters, dateBasis, statusLabel, statusOptions, categoryLabel, ownerLabel }) => ({ key, title, description, group, filters, dateBasis, statusLabel, statusOptions, categoryLabel, ownerLabel }));
  }

  async categories(user: RequestUser, key: string): Promise<string[]> {
    const definition = this.definitionFor(user, key);
    if (!definition.categories) return [];
    return definition.categories(await this.contextFor(user, definition, {}));
  }

  async run(user: RequestUser, key: string, query: RunReportDto): Promise<ReportResult> {
    const definition = this.definitionFor(user, key);
    const filters = cleanFilters(query as unknown as Record<string, unknown>);
    const context = await this.contextFor(user, definition, filters);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const output = context.homeIds.length ? await definition.run(context, { skip: query.skip, take: limit }) : { rows: [], total: 0, summary: [], note: null };
    const paged = Pagination.of(output.rows, output.total, Object.assign(Object.create(Object.getPrototypeOf(query)), query, { page, limit }));
    return {
      key: definition.key,
      title: definition.title,
      generatedAt: new Date().toISOString(),
      columns: definition.columns,
      summary: output.summary,
      filters,
      note: output.note ?? null,
      data: paged.data,
      meta: paged.meta,
    };
  }

  async export(user: RequestUser, key: string, dto: ExportReportDto): Promise<ExportedReport> {
    const definition = this.definitionFor(user, key);
    const format = dto.format as ReportExportFormat;
    const filters = cleanFilters(dto as unknown as Record<string, unknown>);
    const context = await this.contextFor(user, definition, filters);
    const output = context.homeIds.length ? await definition.run(context, { skip: 0, take: REPORT_EXPORT_ROW_CAP + 1 }) : { rows: [], total: 0, summary: [], note: null };
    const truncated = output.rows.length > REPORT_EXPORT_ROW_CAP;
    const rows = truncated ? output.rows.slice(0, REPORT_EXPORT_ROW_CAP) : output.rows;
    const note = [output.note, truncated ? TRUNCATION_NOTE(REPORT_EXPORT_ROW_CAP) : null].filter(Boolean).join(' ') || null;
    const generated = new Date();
    const organisation = await this.prisma.organisation.findFirst({ where: { id: user.organisationId as string }, select: { tradingName: true, legalName: true } });
    const organisationName = organisation?.tradingName ?? organisation?.legalName ?? 'GrowthPlug Care';
    const subtitle = [`Generated ${generated.toISOString().slice(0, 16).replace('T', ' ')} UTC by ${user.name}`, this.describeFilters(filters), `${rows.length} row${rows.length === 1 ? '' : 's'}`].filter(Boolean).join('  ·  ');

    let content: Buffer;
    if (format === 'csv') content = Buffer.from(toCsv(definition.columns, rows, note), 'utf8');
    else if (format === 'xlsx') content = buildWorkbook({ title: definition.title, subtitle, columns: definition.columns, rows, summary: output.summary, note });
    else content = await renderReportPdf({ organisationName, title: definition.title, subtitle, columns: definition.columns, rows, summary: output.summary, note });

    await this.auditLog.record(user, { action: REPORT_AUDIT_ACTION, entityType: REPORT_ENTITY, metadata: { report: definition.key, format, filters, rowCount: rows.length, truncated } });
    return { fileName: `${definition.key}-${generated.toISOString().slice(0, 10)}.${format}`, contentType: EXPORT_CONTENT_TYPES[format], content };
  }

  // ── internals ─────────────────────────────────────────────────────────────
  private canRun(user: RequestUser, definition: ReportDefinition): boolean {
    const scope = homeScopeFor(user.access, definition.permission);
    return scope.all || scope.homeIds.length > 0;
  }

  /** The report when it exists and the user may run it; a missing report and a forbidden one look the same. */
  private definitionFor(user: RequestUser, key: string): ReportDefinition {
    const definition = this.registry.get(key as ReportKey);
    if (!definition) throw new NotFoundException('That report does not exist.');
    if (!this.canRun(user, definition)) throw new ForbiddenException(`You do not have permission to view ${definition.permission.split(':')[0]} information.`);
    return definition;
  }

  private async contextFor(user: RequestUser, definition: ReportDefinition, filters: ReportFilters): Promise<ReportContext> {
    if (!user.organisationId) throw new BadRequestException('Reports are for organisation users.');
    const scope = homeScopeFor(user.access, definition.permission);
    const rows = await this.prisma.careHome.findMany({
      where: scopeToOrganisation(user.organisationId, scope.all ? {} : { id: { in: scope.homeIds } }),
      select: { id: true, name: true, regionId: true, region: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
    const allowed: ReportHome[] = rows.map((row) => ({ id: row.id, name: row.name, regionId: row.regionId, regionName: row.region?.name ?? null }));
    const homes = selectHomes(allowed, filters);
    return { user, organisationId: user.organisationId, homes, homeIds: homes.map((home) => home.id), filters, range: dateRangeOf(filters), today: startOfUtcDay() };
  }

  private describeFilters(filters: ReportFilters): string {
    const parts = Object.entries(filters).filter(([key]) => !['regionId', 'careHomeId', 'ownerId'].includes(key)).map(([key, value]) => `${key.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${value}`);
    if (filters.regionId) parts.push('one region');
    if (filters.careHomeId) parts.push('one care home');
    if (filters.ownerId) parts.push('one owner');
    return parts.length ? `Filters: ${parts.join(', ')}` : '';
  }
}
