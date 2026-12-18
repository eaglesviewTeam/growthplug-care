import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseIntPipe, Patch, Post, Query, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentOrganisation, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { MAX_UPLOAD_BYTES } from '../evidence/constants/evidence.constants';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { ComplianceRegisterService } from './compliance-register.service';
import { CqcAssessmentsService } from './cqc-assessments.service';
import { CqcCatalogueService } from './cqc-catalogue.service';
import { CqcFrameworksService } from './cqc-frameworks.service';
import { CqcInspectionWorkflowService } from './cqc-inspection-workflow.service';
import { CqcMethodologyService } from './cqc-methodology.service';
import { CqcOverviewService } from './cqc-overview.service';
import {
  AnswerLinkDto,
  AssessableItemsQueryDto,
  AssessmentQueryDto,
  CreateMethodologyDto,
  DecideAssessmentDto,
  InspectionOutcomeDto,
  InspectionOutcomeQueryDto,
  UpdateInspectionOutcomeDto,
  LinkAnswerEvidenceDto,
  RaiseItemActionDto,
  RespondDto,
  StartAssessmentDto,
  UpdateMethodologyDto,
} from './dto/cqc-assessment.dto';
import {
  FrameworkBulkDto,
  FrameworkDto,
  FrameworkItemsQueryDto,
  KloeDto,
  PerformanceQueryDto,
  QualityStatementDto,
  RegulationDto,
  ReorderItemsDto,
  UpdateFrameworkDto,
  UpdateKloeDto,
  UpdateQualityStatementDto,
  RevertVersionDto,
  UpdateRegulationDto,
} from './dto/cqc.dto';
import { InspectionOutcomesService } from './inspection-outcomes.service';
import { InspectionReportReaderService } from './inspection-report-reader.service';
import { REPORT_READS_PER_MINUTE } from './constants/inspection-report.constants';

const EVIDENCE_UPLOAD = FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

/**
 * The Inspections area of Compliance: frameworks, inspections and their workflow, official outcomes and the rating
 * rules. Reading needs compliance:view; changing a framework or the rules needs compliance:configure.
 */
@Controller('compliance/cqc')
export class CqcController {
  constructor(
    private readonly catalogue: CqcCatalogueService,
    private readonly frameworksService: CqcFrameworksService,
    private readonly register: ComplianceRegisterService,
    private readonly assessments: CqcAssessmentsService,
    private readonly workflow: CqcInspectionWorkflowService,
    private readonly methodology: CqcMethodologyService,
    private readonly overviewService: CqcOverviewService,
    private readonly outcomes: InspectionOutcomesService,
    private readonly reportReader: InspectionReportReaderService,
  ) {}

  @Get('performance')
  @RequirePermission('compliance', 'view')
  performance(@CurrentUser() user: RequestUser, @Query() query: PerformanceQueryDto) {
    return this.register.cqcPerformance(user, query);
  }

  // ── frameworks ─────────────────────────────────────────────────────────────
  @Get('frameworks')
  @RequirePermission('compliance', 'view')
  frameworks(@CurrentOrganisation() organisationId: string) {
    return this.frameworksService.list(organisationId);
  }

  @Get('frameworks/summary')
  @RequirePermission('compliance', 'view')
  frameworkSummary(@CurrentOrganisation() organisationId: string, @Query() query: FrameworkItemsQueryDto) {
    return this.frameworksService.summary(organisationId, query.frameworkId);
  }

  @Post('frameworks')
  @RequirePermission('compliance', 'configure', 'organisation')
  createFramework(@CurrentUser() user: RequestUser, @Body() dto: FrameworkDto) {
    return this.frameworksService.create(user, dto);
  }

  @Post('frameworks/platform/:key')
  @RequirePermission('compliance', 'configure', 'organisation')
  installPlatformFramework(@CurrentUser() user: RequestUser, @Param('key') key: string) {
    return this.frameworksService.installPlatform(user, key);
  }

  @Patch('frameworks/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateFramework(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateFrameworkDto) {
    return this.frameworksService.update(user, id, dto);
  }

  @Delete('frameworks/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  deleteFramework(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.frameworksService.remove(user, id);
  }

  @Post('frameworks/:id/reset')
  @RequirePermission('compliance', 'configure', 'organisation')
  resetFramework(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.frameworksService.resetToPlatform(user, id);
  }

  @Post('frameworks/:id/bulk')
  @RequirePermission('compliance', 'configure', 'organisation')
  bulkUpload(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: FrameworkBulkDto) {
    return this.frameworksService.bulkUpload(user, id, dto);
  }

  // ── framework items ────────────────────────────────────────────────────────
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

  @Post('quality-statements/reorder')
  @HttpCode(204)
  @RequirePermission('compliance', 'configure', 'organisation')
  async reorderStatements(@CurrentUser() user: RequestUser, @Body() dto: ReorderItemsDto) {
    await this.catalogue.reorder(user, 'QualityStatement', dto);
  }

  @Get('quality-statements/:id/versions')
  @RequirePermission('compliance', 'view')
  statementVersions(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.itemVersions(organisationId, 'QualityStatement', id);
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

  @Post('kloes/reorder')
  @HttpCode(204)
  @RequirePermission('compliance', 'configure', 'organisation')
  async reorderKloes(@CurrentUser() user: RequestUser, @Body() dto: ReorderItemsDto) {
    await this.catalogue.reorder(user, 'Kloe', dto);
  }

  @Get('kloes/:id/versions')
  @RequirePermission('compliance', 'view')
  kloeVersions(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.itemVersions(organisationId, 'Kloe', id);
  }

  @Patch('kloes/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateKloe(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateKloeDto) {
    return this.catalogue.updateKloe(user, id, dto);
  }

  // ── regulations ────────────────────────────────────────────────────────────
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

  @Get('regulations/:id')
  @RequirePermission('compliance', 'view')
  regulationDetail(@CurrentOrganisation() organisationId: string, @Param('id') id: string) {
    return this.catalogue.regulationDetail(organisationId, id);
  }

  @Patch('regulations/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateRegulation(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRegulationDto) {
    return this.catalogue.updateRegulation(user, id, dto);
  }

  @Post('regulations/:id/revert')
  @HttpCode(200)
  @RequirePermission('compliance', 'configure', 'organisation')
  revertRegulation(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RevertVersionDto) {
    return this.catalogue.revertRegulation(user, id, dto.version);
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

  // ── official inspection outcomes ───────────────────────────────────────────
  @Get('outcomes')
  @RequirePermission('compliance', 'view')
  outcomeList(@CurrentUser() user: RequestUser, @Query() query: InspectionOutcomeQueryDto) {
    return this.outcomes.list(user, query);
  }

  @Post('outcomes')
  @RequirePermission('compliance', 'create')
  recordOutcome(@CurrentUser() user: RequestUser, @Body() dto: InspectionOutcomeDto) {
    return this.outcomes.create(user, dto);
  }

  @Get('outcomes/:id')
  @RequirePermission('compliance', 'view')
  outcomeOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.outcomes.get(user, id);
  }

  @Patch('outcomes/:id')
  @RequirePermission('compliance', 'edit')
  editOutcome(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateInspectionOutcomeDto) {
    return this.outcomes.update(user, id, dto);
  }

  /** AI reads the attached report and suggests actions. Nothing is saved: the manager chooses which become actions. */
  @Post('outcomes/:id/read-report')
  @HttpCode(200)
  @Throttle({ default: { limit: REPORT_READS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('compliance', 'edit')
  readReport(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.reportReader.analyse(user, id);
  }

  // Outcomes are archived, never deleted: an inspection that happened stays on the record.
  @Post('outcomes/:id/archive')
  @HttpCode(200)
  @RequirePermission('compliance', 'edit')
  archiveOutcome(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.outcomes.archive(user, id);
  }

  @Post('outcomes/:id/restore')
  @HttpCode(200)
  @RequirePermission('compliance', 'edit')
  restoreOutcome(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.outcomes.restore(user, id);
  }

  // ── inspections ────────────────────────────────────────────────────────────
  @Get('assessments')
  @RequirePermission('compliance', 'view')
  assessmentList(@CurrentUser() user: RequestUser, @Query() query: AssessmentQueryDto) {
    return this.assessments.list(user, query);
  }

  @Get('assessments/assessable-items')
  @RequirePermission('compliance', 'view')
  assessableItems(@CurrentUser() user: RequestUser, @Query() query: AssessableItemsQueryDto) {
    return this.assessments.assessableItems(user, query.frameworkIds.split(',').map((id) => id.trim()).filter(Boolean));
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

  @Post('assessments/:id/start')
  @RequirePermission('compliance', 'view')
  startScheduled(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assessments.startScheduled(user, id);
  }

  @Post('assessments/:id/duplicate')
  @RequirePermission('compliance', 'create')
  duplicate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assessments.duplicate(user, id);
  }

  @Patch('assessments/:id/items/:itemId')
  @RequirePermission('compliance', 'view')
  respond(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: RespondDto) {
    return this.workflow.respond(user, id, itemId, dto);
  }

  @Post('assessments/:id/items/:itemId/questions/:index/evidence')
  @RequirePermission('evidence', 'create')
  @UseInterceptors(EVIDENCE_UPLOAD)
  uploadAnswerEvidence(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Param('index', ParseIntPipe) index: number, @UploadedFile() file: UploadedFileInput, @Body('title') title?: string) {
    return this.workflow.uploadAnswerEvidence(user, id, itemId, index, file, typeof title === 'string' ? title : undefined);
  }

  @Post('assessments/:id/items/:itemId/questions/:index/evidence/link')
  @RequirePermission('compliance', 'view')
  linkAnswerEvidence(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Param('index', ParseIntPipe) index: number, @Body() dto: LinkAnswerEvidenceDto) {
    return this.workflow.linkAnswerEvidence(user, id, itemId, index, dto.evidenceId);
  }

  @Post('assessments/:id/items/:itemId/questions/:index/links')
  @RequirePermission('compliance', 'view')
  addAnswerLink(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Param('index', ParseIntPipe) index: number, @Body() dto: AnswerLinkDto) {
    return this.workflow.addAnswerLink(user, id, itemId, index, dto);
  }

  @Delete('assessments/:id/items/:itemId/questions/:index/links/:linkIndex')
  @RequirePermission('compliance', 'view')
  removeAnswerLink(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Param('index', ParseIntPipe) index: number, @Param('linkIndex', ParseIntPipe) linkIndex: number) {
    return this.workflow.removeAnswerLink(user, id, itemId, index, linkIndex);
  }

  @Delete('assessments/:id/items/:itemId/questions/:index/evidence/:evidenceId')
  @RequirePermission('compliance', 'view')
  removeAnswerEvidence(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Param('index', ParseIntPipe) index: number, @Param('evidenceId') evidenceId: string) {
    return this.workflow.removeAnswerEvidence(user, id, itemId, index, evidenceId);
  }

  @Post('assessments/:id/items/:itemId/action')
  @RequirePermission('correctiveAction', 'create')
  raiseItemAction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('itemId') itemId: string, @Body() dto: RaiseItemActionDto) {
    return this.workflow.raiseItemAction(user, id, itemId, dto);
  }

  @Post('assessments/:id/submit')
  @RequirePermission('compliance', 'view')
  submitAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.workflow.submit(user, id);
  }

  @Post('assessments/:id/review')
  @RequirePermission('compliance', 'view')
  reviewAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAssessmentDto) {
    return this.workflow.review(user, id, dto);
  }

  @Post('assessments/:id/approve')
  @RequirePermission('compliance', 'approve')
  approveAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAssessmentDto) {
    return this.workflow.approve(user, id, dto);
  }

  @Post('assessments/:id/return')
  @RequirePermission('compliance', 'view')
  returnAssessment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAssessmentDto) {
    return this.workflow.returnAssessment(user, id, dto);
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

  @Post('methodology/:id/revert')
  @HttpCode(200)
  @RequirePermission('compliance', 'configure', 'organisation')
  revertMethodology(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.methodology.revert(user, id);
  }

  @Post('methodology/:id/activate')
  @RequirePermission('compliance', 'configure', 'organisation')
  activateMethodology(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.methodology.activate(user, id);
  }
}
