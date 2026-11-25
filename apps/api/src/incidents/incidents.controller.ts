import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { CloseIncidentDto, CompleteTriageDto, ListIncidentsDto, ReportIncidentDto, ReviewIncidentDto, SubmitInvestigationDto, UpdateIncidentDto } from './dto/incident.dto';
import { CreateIncidentCategoryDto, ListIncidentCategoriesDto, SaveEscalationRuleDto, UpdateIncidentCategoryDto } from './dto/incident-settings.dto';
import { IncidentCategoriesService } from './incident-categories.service';
import { IncidentEscalationService } from './incident-escalation.service';
import { IncidentWorkflowService } from './incident-workflow.service';
import { IncidentsService } from './incidents.service';

@Controller('incidents')
export class IncidentsController {
  constructor(
    private readonly incidents: IncidentsService,
    private readonly workflow: IncidentWorkflowService,
    private readonly categories: IncidentCategoriesService,
    private readonly escalation: IncidentEscalationService,
  ) {}

  // Static routes come first so "categories" is never read as an incident id.
  @Get('stats')
  @RequirePermission('incident', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.incidents.stats(user, this.incidents.homeIdsFor(user));
  }

  /** Anyone who can report needs the list of categories to fill in the form. */
  @Get('categories')
  @RequirePermission('incident', 'create')
  listCategories(@CurrentUser() user: RequestUser, @Query() query: ListIncidentCategoriesDto) {
    return this.categories.list(user.organisationId, query.includeInactive === 'true');
  }

  @Post('categories')
  @RequirePermission('incident', 'configure', 'organisation')
  createCategory(@CurrentUser() user: RequestUser, @Body() dto: CreateIncidentCategoryDto) {
    return this.categories.create(user, dto);
  }

  @Patch('categories/:id')
  @RequirePermission('incident', 'configure', 'organisation')
  updateCategory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateIncidentCategoryDto) {
    return this.categories.update(user, id, dto);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  @RequirePermission('incident', 'configure', 'organisation')
  async deleteCategory(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.categories.remove(user, id);
  }

  @Get('escalation-rules')
  @RequirePermission('incident', 'configure', 'organisation')
  listRules(@CurrentUser() user: RequestUser) {
    return this.escalation.list(user.organisationId);
  }

  @Post('escalation-rules')
  @RequirePermission('incident', 'configure', 'organisation')
  createRule(@CurrentUser() user: RequestUser, @Body() dto: SaveEscalationRuleDto) {
    return this.escalation.create(user, dto);
  }

  @Patch('escalation-rules/:id')
  @RequirePermission('incident', 'configure', 'organisation')
  updateRule(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveEscalationRuleDto) {
    return this.escalation.update(user, id, dto);
  }

  @Delete('escalation-rules/:id')
  @HttpCode(204)
  @RequirePermission('incident', 'configure', 'organisation')
  async deleteRule(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.escalation.remove(user, id);
  }

  // Incidents
  @Get()
  @RequirePermission('incident', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListIncidentsDto) {
    return this.incidents.list(user, query);
  }

  @Post()
  @RequirePermission('incident', 'create')
  report(@CurrentUser() user: RequestUser, @Body() dto: ReportIncidentDto) {
    return this.incidents.report(user, dto);
  }

  @Get(':id')
  @RequirePermission('incident', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.incidents.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('incident', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateIncidentDto) {
    return this.incidents.update(user, id, dto);
  }

  @Post(':id/start-triage')
  @HttpCode(200)
  @RequirePermission('incident', 'assign')
  startTriage(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.workflow.startTriage(user, id);
  }

  @Post(':id/triage')
  @HttpCode(200)
  @RequirePermission('incident', 'assign')
  completeTriage(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CompleteTriageDto) {
    return this.workflow.completeTriage(user, id, dto);
  }

  /** The named investigator holds `edit`; the service also lets the investigator in even without `view`. */
  @Post(':id/investigation')
  @HttpCode(200)
  @RequirePermission('incident', 'edit')
  submitInvestigation(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SubmitInvestigationDto) {
    return this.workflow.submitInvestigation(user, id, dto);
  }

  @Post(':id/review')
  @HttpCode(200)
  @RequirePermission('incident', 'close')
  review(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReviewIncidentDto) {
    return this.workflow.review(user, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @RequirePermission('incident', 'close')
  close(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CloseIncidentDto) {
    return this.workflow.close(user, id, dto);
  }

  @Get(':id/activity')
  @RequirePermission('incident', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.incidents.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('incident', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.incidents.addComment(user, id, dto.body);
  }
}
