import { Body, Controller, Get, Header, Param, Patch, Post, Query, StreamableFile } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentOrganisation, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { CqcOverviewService } from './cqc-overview.service';
import { ComplianceRegisterService } from './compliance-register.service';
import { AssessmentQueryDto, CreateMethodologyDto, DecideAssessmentDto, RespondDto, StartAssessmentDto, UpdateMethodologyDto } from './dto/cqc-assessment.dto';
import {
  FrameworkDto,
  FrameworkItemsQueryDto,
  KloeDto,
  PerformanceQueryDto,
  QualityStatementDto,
  RegulationDto,
  UpdateFrameworkDto,
  UpdateKloeDto,
  UpdateQualityStatementDto,
  UpdateRegulationDto,
} from './dto/cqc.dto';

/** CQC area of Compliance: the framework catalogue and the indicative rating. Reading needs compliance:view; changing the catalogue needs compliance:configure. */
@Controller('compliance/cqc')
export class CqcController {
  constructor(
    private readonly catalogue: CqcCatalogueService,
    private readonly register: ComplianceRegisterService,
    private readonly assessments: CqcAssessmentsService,
    private readonly methodology: CqcMethodologyService,
    private readonly overviewService: CqcOverviewService,
  ) {}

  @Get('performance')
  @RequirePermission('compliance', 'view')
  performance(@CurrentUser() user: RequestUser, @Query() query: PerformanceQueryDto) {
    return this.register.cqcPerformance(user, query);
  }

  @Get('frameworks')
  @RequirePermission('compliance', 'view')
  frameworks(@CurrentOrganisation() organisationId: string) {
    return this.catalogue.frameworks(organisationId);
  }

  @Post('frameworks')
  @RequirePermission('compliance', 'configure', 'organisation')
  createFramework(@CurrentUser() user: RequestUser, @Body() dto: FrameworkDto) {
    return this.catalogue.createFramework(user, dto);
  }

  @Patch('frameworks/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateFramework(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateFrameworkDto) {
    return this.catalogue.updateFramework(user, id, dto);
  }

  @Get('quality-statements/:id/versions')
  @RequirePermission('compliance', 'view')
  statementVersions(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.itemVersions(organisationId, 'QualityStatement', id);
  }

  @Get('kloes/:id/versions')
  @RequirePermission('compliance', 'view')
  kloeVersions(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.itemVersions(organisationId, 'Kloe', id);
  }

  @Get('quality-statements')
  @RequirePermission('compliance', 'view')
  qualityStatements(@CurrentOrganisation() organisationId: string, @Query() query: FrameworkItemsQueryDto) {
    return this.catalogue.qualityStatements(organisationId, query);
  }

  @Post('quality-statements')
  @RequirePermission('compliance', 'configure', 'organisation')
  createQualityStatement(@CurrentUser() user: RequestUser, @Body() dto: QualityStatementDto) {
    return this.catalogue.createQualityStatement(user, dto);
  }

  @Patch('quality-statements/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateQualityStatement(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateQualityStatementDto) {
    return this.catalogue.updateQualityStatement(user, id, dto);
  }

  @Get('kloes')
  @RequirePermission('compliance', 'view')
  kloes(@CurrentOrganisation() organisationId: string, @Query() query: FrameworkItemsQueryDto) {
    return this.catalogue.kloes(organisationId, query);
  }

  @Post('kloes')
  @RequirePermission('compliance', 'configure', 'organisation')
  createKloe(@CurrentUser() user: RequestUser, @Body() dto: KloeDto) {
    return this.catalogue.createKloe(user, dto);
  }

  @Patch('kloes/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateKloe(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateKloeDto) {
    return this.catalogue.updateKloe(user, id, dto);
  }

  @Get('regulations')
  @RequirePermission('compliance', 'view')
  regulations(@CurrentOrganisation() organisationId: string) {
    return this.catalogue.regulations(organisationId);
  }

  @Post('regulations')
  @RequirePermission('compliance', 'configure', 'organisation')
  createRegulation(@CurrentUser() user: RequestUser, @Body() dto: RegulationDto) {
    return this.catalogue.createRegulation(user, dto);
  }

  @Patch('regulations/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateRegulation(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRegulationDto) {
    return this.catalogue.updateRegulation(user, id, dto);
  }

  // ── overview and report ────────────────────────────────────────────────────
  @Get('overview')
  @RequirePermission('compliance', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: PerformanceQueryDto) {
    return this.overviewService.overview(user, query);
  }

  @Get('report')
  @RequirePermission('compliance', 'view')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'attachment; filename="cqc-report.pdf"')
  async report(@CurrentUser() user: RequestUser, @Query() query: PerformanceQueryDto) {
    return new StreamableFile(await this.overviewService.report(user, query));
  }

  // ── framework library ──────────────────────────────────────────────────────
  @Get('frameworks/summary')
  @RequirePermission('compliance', 'view')
  frameworkSummary(@CurrentOrganisation() organisationId: string, @Query() query: FrameworkItemsQueryDto) {
    return this.catalogue.frameworkSummary(organisationId, query.frameworkId);
  }

  @Get('regulations/:id')
  @RequirePermission('compliance', 'view')
  regulationDetail(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.regulationDetail(organisationId, id);
  }

  // ── assessments ────────────────────────────────────────────────────────────
  @Get('assessments')
  @RequirePermission('compliance', 'view')
  assessmentList(@CurrentUser() user: RequestUser, @Query() query: AssessmentQueryDto) {
    return this.assessments.list(user, query);
  }

  @Post('assessments')
  @RequirePermission('compliance', 'create')
  startAssessment(@CurrentUser() user: RequestUser, @Body() dto: StartAssessmentDto) {
    return this.assessments.start(user, dto);
  }

  @Get('assessments/:id')
  @RequirePermission('compliance', 'view')
  assessment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assessments.get(user, id);
  }

  @Patch('assessments/:id/items/:itemId')
  @RequirePermission('compliance', 'view')
  respond(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: RespondDto) {
    return this.assessments.respond(user, id, itemId, dto);
  }

  @Post('assessments/:id/submit')
  @RequirePermission('compliance', 'view')
  submitAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assessments.submit(user, id);
  }

  @Post('assessments/:id/approve')
  @RequirePermission('compliance', 'approve')
  approveAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAssessmentDto) {
    return this.assessments.approve(user, id, dto);
  }

  @Post('assessments/:id/return')
  @RequirePermission('compliance', 'approve')
  returnAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAssessmentDto) {
    return this.assessments.returnAssessment(user, id, dto);
  }

  // ── rating engine rules ────────────────────────────────────────────────────
  @Get('methodology')
  @RequirePermission('compliance', 'view')
  methodologies(@CurrentOrganisation() organisationId: string) {
    return this.methodology.list(organisationId);
  }

  @Post('methodology')
  @RequirePermission('compliance', 'configure', 'organisation')
  createMethodology(@CurrentUser() user: RequestUser, @Body() dto: CreateMethodologyDto) {
    return this.methodology.create(user, dto);
  }

  @Patch('methodology/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateMethodology(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateMethodologyDto) {
    return this.methodology.update(user, id, dto);
  }

  @Post('methodology/:id/activate')
  @RequirePermission('compliance', 'configure', 'organisation')
  activateMethodology(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.methodology.activate(user, id);
  }
}
