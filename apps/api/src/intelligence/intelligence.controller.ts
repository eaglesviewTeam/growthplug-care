import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PLANS_PER_MINUTE, REPORTS_PER_MINUTE } from './constants/intelligence.constants';
import {
  AcceptClassificationDto, CreatePlanActionsDto, DraftReportDto, GeneratePlanDto, ImportRegulatoryDto, ListClassificationsDto, ListPlansDto, ListRegulatoryDto,
  RaiseRegulatoryActionsDto, RenderReportPdfDto, SaveRegulatoryUpdateDto, SetRegulatoryStatusDto, UpdatePlanDto, UpdateRegulatoryUpdateDto,
} from './dto/intelligence.dto';
import { EvidenceClassificationService } from './evidence-classification.service';
import { ImprovementPlansService } from './improvement-plans.service';
import { IntelligenceService } from './intelligence.service';
import { ManagementReportsService } from './management-reports.service';
import { RegulatoryService } from './regulatory.service';

@Controller('intelligence')
export class IntelligenceController {
  constructor(private readonly intelligence: IntelligenceService) {}

  @Get('stats')
  @RequirePermission('insight', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.intelligence.stats(user, user.access.allHomeIds);
  }

  @Get('capabilities')
  @RequirePermission('insight', 'view')
  capabilities(@CurrentUser() user: RequestUser) {
    return this.intelligence.capabilities(user);
  }
}

@Controller('intelligence/evidence')
export class EvidenceClassificationController {
  constructor(private readonly classification: EvidenceClassificationService) {}

  @Get()
  @RequirePermission('evidence', 'edit')
  list(@CurrentUser() user: RequestUser, @Query() query: ListClassificationsDto) {
    return this.classification.list(user, query);
  }

  @Post('classify/:evidenceId')
  @HttpCode(200)
  @RequirePermission('evidence', 'edit')
  classify(@CurrentUser() user: RequestUser, @Param('evidenceId') evidenceId: string) {
    return this.classification.classifyOnRequest(user, evidenceId);
  }

  @Post(':id/accept')
  @HttpCode(200)
  @RequirePermission('evidence', 'edit')
  accept(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AcceptClassificationDto) {
    return this.classification.accept(user, id, dto);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @RequirePermission('evidence', 'edit')
  reject(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.classification.reject(user, id);
  }
}

@Controller('intelligence/regulatory')
export class RegulatoryController {
  constructor(private readonly regulatory: RegulatoryService) {}

  @Get()
  @RequirePermission('insight', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListRegulatoryDto) {
    return this.regulatory.list(user, query);
  }

  @Post()
  @RequirePermission('insight', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: SaveRegulatoryUpdateDto) {
    return this.regulatory.create(user, dto);
  }

  @Post('import')
  @HttpCode(200)
  @RequirePermission('insight', 'create')
  importRows(@CurrentUser() user: RequestUser, @Body() dto: ImportRegulatoryDto) {
    return this.regulatory.importRows(user, dto.format, dto.content);
  }

  @Get(':id')
  @RequirePermission('insight', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.regulatory.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('insight', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRegulatoryUpdateDto) {
    return this.regulatory.update(user, id, dto);
  }

  @Post(':id/analyse')
  @HttpCode(200)
  @Throttle({ default: { limit: PLANS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('insight', 'edit')
  analyse(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.regulatory.analyse(user, id);
  }

  @Post(':id/status')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  setStatus(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SetRegulatoryStatusDto) {
    return this.regulatory.setStatus(user, id, dto);
  }

  @Post(':id/tasks')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  createTasks(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.regulatory.createReviewTasks(user, id);
  }

  @Post(':id/actions')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'create')
  raiseActions(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RaiseRegulatoryActionsDto) {
    return this.regulatory.raiseActions(user, id, dto);
  }
}

@Controller('intelligence/plans')
export class ImprovementPlansController {
  constructor(private readonly plans: ImprovementPlansService) {}

  @Get()
  @RequirePermission('insight', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListPlansDto) {
    return this.plans.list(user, query);
  }

  @Post('generate')
  @HttpCode(200)
  @Throttle({ default: { limit: PLANS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('insight', 'create')
  generate(@CurrentUser() user: RequestUser, @Body() dto: GeneratePlanDto) {
    return this.plans.generate(user, dto);
  }

  @Get(':id')
  @RequirePermission('insight', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('insight', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return this.plans.update(user, id, dto);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.approve(user, id);
  }

  @Post(':id/start')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  start(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.start(user, id);
  }

  @Post(':id/complete')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  complete(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.complete(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.cancel(user, id);
  }

  @Post(':id/create-actions')
  @HttpCode(200)
  @RequirePermission('correctiveAction', 'create')
  createActions(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CreatePlanActionsDto) {
    return this.plans.createActions(user, id, dto);
  }
}

@Controller('intelligence/reports')
export class ManagementReportsController {
  constructor(private readonly reports: ManagementReportsService) {}

  @Get()
  @RequirePermission('insight', 'view')
  catalogue(@CurrentUser() user: RequestUser) {
    return this.reports.catalogue(user);
  }

  @Post('draft')
  @HttpCode(200)
  @Throttle({ default: { limit: REPORTS_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('insight', 'view')
  draft(@CurrentUser() user: RequestUser, @Body() dto: DraftReportDto) {
    return this.reports.draft(user, dto);
  }

  @Post('pdf')
  @HttpCode(200)
  @RequirePermission('insight', 'view')
  pdf(@CurrentUser() user: RequestUser, @Body() dto: RenderReportPdfDto) {
    return this.reports.pdf(user, dto);
  }
}
