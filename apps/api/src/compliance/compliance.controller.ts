import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { ActivityService } from '../activity/activity.service';
import { CurrentOrganisation, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { COMPLIANCE_ASSIGNMENT_ENTITY } from './constants/compliance.constants';
import { ApprovalsQueueService } from './approvals-queue.service';
import { ComplianceOverviewService } from './compliance-overview.service';
import { ComplianceRegisterService } from './compliance-register.service';
import { ComplianceRequirementsService } from './compliance-requirements.service';
import { ComplianceReviewsService } from './compliance-reviews.service';
import {
  AddAssignmentsDto,
  CategoryDto,
  CreateRequirementDto,
  DecideReviewDto,
  RegisterQueryDto,
  ReviewQueueQueryDto,
  ScoreQueryDto,
  SubmitReviewDto,
  UpdateAssignmentDto,
  UpdateCategoryDto,
  UpdateRequirementDto,
} from './dto/compliance.dto';

@Controller('compliance')
export class ComplianceController {
  constructor(
    private readonly register: ComplianceRegisterService,
    private readonly requirements: ComplianceRequirementsService,
    private readonly reviews: ComplianceReviewsService,
    private readonly approvals: ApprovalsQueueService,
    private readonly activity: ActivityService,
    private readonly overview: ComplianceOverviewService,
  ) {}

  // categories
  @Get('categories')
  @RequirePermission('compliance', 'view')
  categories(@CurrentOrganisation() organisationId: string) {
    return this.requirements.categories(organisationId);
  }

  @Post('categories')
  @RequirePermission('compliance', 'configure', 'organisation')
  createCategory(@CurrentUser() user: RequestUser, @Body() dto: CategoryDto) {
    return this.requirements.createCategory(user, dto);
  }

  @Patch('categories/:id')
  @RequirePermission('compliance', 'configure', 'organisation')
  updateCategory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.requirements.updateCategory(user, id, dto);
  }

  // register and score
  @Get('register')
  @RequirePermission('compliance', 'view')
  registerList(@CurrentUser() user: RequestUser, @Query() query: RegisterQueryDto) {
    return this.register.register(user, query);
  }

  /** Counts for the Compliance overview tiles, each limited to what the person can see. */
  @Get('overview-summary')
  @RequirePermission('compliance', 'view')
  overviewSummary(@CurrentUser() user: RequestUser, @Query() query: ScoreQueryDto) {
    return this.overview.summary(user, query);
  }

  @Get('score')
  @RequirePermission('compliance', 'view')
  score(@CurrentUser() user: RequestUser, @Query() query: ScoreQueryDto) {
    return this.register.score(user, query);
  }

  // requirements
  @Post('requirements')
  @RequirePermission('compliance', 'create')
  createRequirement(@CurrentUser() user: RequestUser, @Body() dto: CreateRequirementDto) {
    return this.requirements.create(user, dto);
  }

  @Get('requirements/:id')
  @RequirePermission('compliance', 'view')
  requirement(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.requirements.get(user, id);
  }

  @Patch('requirements/:id')
  @RequirePermission('compliance', 'edit')
  updateRequirement(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRequirementDto) {
    return this.requirements.update(user, id, dto);
  }

  @Delete('requirements/:id')
  @HttpCode(204)
  @RequirePermission('compliance', 'archive')
  async archiveRequirement(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.requirements.archive(user, id);
  }

  @Post('requirements/:id/assignments')
  @RequirePermission('compliance', 'assign')
  addAssignments(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddAssignmentsDto) {
    return this.requirements.addAssignments(user, id, dto);
  }

  // assignments (a requirement in one home)
  @Get('assignments/:id')
  @RequirePermission('compliance', 'view')
  assignment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.register.detail(user, id);
  }

  @Patch('assignments/:id')
  @RequirePermission('compliance', 'assign')
  updateAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateAssignmentDto) {
    return this.requirements.updateAssignment(user, id, dto);
  }

  @Delete('assignments/:id')
  @HttpCode(204)
  @RequirePermission('compliance', 'archive')
  async removeAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.requirements.removeAssignment(user, id);
  }

  @Post('assignments/:id/reviews')
  @RequirePermission('compliance', 'submit')
  submitReview(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SubmitReviewDto) {
    return this.reviews.submit(user, id, dto);
  }

  @Get('assignments/:id/activity')
  @RequirePermission('compliance', 'view')
  async comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.register.detail(user, id);
    return this.activity.list(user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, id);
  }

  @Post('assignments/:id/activity')
  @RequirePermission('compliance', 'view')
  async addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    await this.register.detail(user, id);
    await this.activity.add(user, user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, id, dto.body);
    return this.activity.list(user.organisationId, COMPLIANCE_ASSIGNMENT_ENTITY, id);
  }

  // approval
  @Get('reviews')
  @RequirePermission('compliance', 'approve')
  queue(@CurrentUser() user: RequestUser, @Query() query: ReviewQueueQueryDto) {
    return this.approvals.queue(user, query);
  }

  @Post('reviews/:id/approve')
  @HttpCode(200)
  @RequirePermission('compliance', 'approve')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideReviewDto) {
    return this.reviews.approve(user, id, dto);
  }

  @Post('reviews/:id/return')
  @HttpCode(200)
  @RequirePermission('compliance', 'reject')
  returnReview(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideReviewDto) {
    return this.reviews.returnReview(user, id, dto);
  }
}
