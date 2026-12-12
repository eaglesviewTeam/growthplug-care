import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { CareAssessmentsService } from './care-assessments.service';
import { CareObservationsService } from './care-observations.service';
import { CareOversightService } from './care-oversight.service';
import { CarePlansService } from './care-plans.service';
import { CareService } from './care.service';
import { ListAssessmentsDto, RecordAssessmentDto } from './dto/care-assessment.dto';
import { ListObservationsDto, RecordObservationsDto } from './dto/care-observation.dto';
import { ListCareResidentsDto, OversightItemsQueryDto, OversightQueryDto } from './dto/care-oversight.dto';
import { ApproveCarePlanDto, ArchiveCarePlanDto, CreateCarePlanDto, ListCarePlansDto, RecordCareReviewDto, UpdateCarePlanDto } from './dto/care-plan.dto';

/**
 * Resident health information. Every route needs a clinical permission and the services narrow it to the
 * user's own homes; a record outside them is answered with 404.
 */
@Controller('care')
export class CareController {
  constructor(
    private readonly care: CareService,
    private readonly oversight: CareOversightService,
    private readonly plans: CarePlansService,
    private readonly assessments: CareAssessmentsService,
    private readonly observations: CareObservationsService,
  ) {}

  // Static routes come first so "oversight" and "plans" are never read as an id.
  @Get('oversight')
  @RequirePermission('clinical', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: OversightQueryDto) {
    return this.oversight.overview(user, query);
  }

  @Get('oversight/items')
  @RequirePermission('clinical', 'view')
  items(@CurrentUser() user: RequestUser, @Query() query: OversightItemsQueryDto) {
    return this.oversight.items(user, query);
  }

  @Get('stats')
  @RequirePermission('clinical', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.care.statsForUser(user);
  }

  /** Anyone who can record an assessment needs the question sets. */
  @Get('assessment-types')
  @RequirePermission('clinical', 'create')
  assessmentTypes(@CurrentUser() user: RequestUser) {
    return this.assessments.definitions(user);
  }

  /** The residents the person can record for, so they can choose who they are with. */
  @Get('residents')
  @RequirePermission('clinical', 'create')
  residents(@CurrentUser() user: RequestUser, @Query() query: ListCareResidentsDto) {
    return this.care.recordableResidents(user, query);
  }

  @Get('residents/:residentId/summary')
  @RequirePermission('clinical', 'view')
  summary(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string) {
    return this.care.residentSummary(user, residentId);
  }

  // Care plans
  @Get('plans/usage')
  @RequirePermission('clinical', 'view')
  planUsage(@CurrentUser() user: RequestUser, @Query('careHomeId') careHomeId?: string) {
    return this.plans.usage(user, careHomeId);
  }

  @Get('plans')
  @RequirePermission('clinical', 'view')
  listPlans(@CurrentUser() user: RequestUser, @Query() query: ListCarePlansDto) {
    return this.plans.list(user, query);
  }

  @Post('plans')
  @RequirePermission('clinical', 'edit')
  createPlan(@CurrentUser() user: RequestUser, @Body() dto: CreateCarePlanDto) {
    return this.plans.create(user, dto);
  }

  @Get('plans/:id')
  @RequirePermission('clinical', 'view')
  plan(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.get(user, id);
  }

  @Patch('plans/:id')
  @RequirePermission('clinical', 'edit')
  updatePlan(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCarePlanDto) {
    return this.plans.update(user, id, dto);
  }

  @Post('plans/:id/submit')
  @HttpCode(200)
  @RequirePermission('clinical', 'edit')
  submitPlan(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.submit(user, id);
  }

  @Post('plans/:id/approve')
  @HttpCode(200)
  @RequirePermission('clinical', 'approve')
  approvePlan(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ApproveCarePlanDto) {
    return this.plans.approve(user, id, dto);
  }

  @Post('plans/:id/review')
  @HttpCode(200)
  @RequirePermission('clinical', 'edit')
  reviewPlan(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RecordCareReviewDto) {
    return this.plans.review(user, id, dto);
  }

  @Post('plans/:id/archive')
  @HttpCode(200)
  @RequirePermission('clinical', 'approve')
  archivePlan(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ArchiveCarePlanDto) {
    return this.plans.archive(user, id, dto);
  }

  @Post('plans/:id/new-version')
  @RequirePermission('clinical', 'edit')
  newVersion(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.newVersion(user, id);
  }

  @Get('plans/:id/activity')
  @RequirePermission('clinical', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plans.comments(user, id);
  }

  @Post('plans/:id/activity')
  @RequirePermission('clinical', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.plans.addComment(user, id, dto.body);
  }

  // Assessments
  @Get('assessments')
  @RequirePermission('clinical', 'view')
  listAssessments(@CurrentUser() user: RequestUser, @Query() query: ListAssessmentsDto) {
    return this.assessments.list(user, query);
  }

  /** Needs clinical:create only. */
  @Post('assessments')
  @RequirePermission('clinical', 'create')
  recordAssessment(@CurrentUser() user: RequestUser, @Body() dto: RecordAssessmentDto) {
    return this.assessments.record(user, dto);
  }

  @Get('assessments/:id')
  @RequirePermission('clinical', 'view')
  assessment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assessments.get(user, id);
  }

  // Observations
  @Get('observations')
  @RequirePermission('clinical', 'view')
  listObservations(@CurrentUser() user: RequestUser, @Query() query: ListObservationsDto) {
    return this.observations.list(user, query);
  }

  /** Needs clinical:create only. */
  @Post('observations')
  @RequirePermission('clinical', 'create')
  recordObservations(@CurrentUser() user: RequestUser, @Body() dto: RecordObservationsDto) {
    return this.observations.record(user, dto);
  }
}
