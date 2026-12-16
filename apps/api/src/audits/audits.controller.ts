import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { AuditRoleHoldersService } from './audit-role-holders.service';
import { AuditTemplatesService } from './audit-templates.service';
import { AuditsService } from './audits.service';
import { ListTemplatesDto, SaveTemplateDto } from './dto/audit-template.dto';
import { AuditRoleHoldersQueryDto, CancelAuditDto, DecideAuditDto, FollowUpAuditDto, ListAuditsDto, SaveAnswersDto, ScheduleAuditDto, UpdateAuditDto } from './dto/audit.dto';

@Controller('audits')
export class AuditsController {
  constructor(
    private readonly audits: AuditsService,
    private readonly templates: AuditTemplatesService,
    private readonly roleHolderLookup: AuditRoleHoldersService,
  ) {}

  // Templates are declared first so "templates" is never read as an audit id.
  @Get('templates')
  @RequirePermission('audit', 'view')
  listTemplates(@CurrentUser() user: RequestUser, @Query() query: ListTemplatesDto) {
    return this.templates.list(user, query);
  }

  @Post('templates')
  @RequirePermission('audit', 'configure', 'organisation')
  createTemplate(@CurrentUser() user: RequestUser, @Body() dto: SaveTemplateDto) {
    return this.templates.create(user, dto);
  }

  @Get('templates/:id')
  @RequirePermission('audit', 'view')
  template(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.templates.get(user, id);
  }

  @Put('templates/:id')
  @RequirePermission('audit', 'configure', 'organisation')
  updateTemplate(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveTemplateDto) {
    return this.templates.update(user, id, dto);
  }

  @Post('templates/:id/publish')
  @HttpCode(200)
  @RequirePermission('audit', 'configure', 'organisation')
  publish(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.templates.publish(user, id);
  }

  @Post('templates/:id/new-version')
  @RequirePermission('audit', 'configure', 'organisation')
  newVersion(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.templates.newVersion(user, id);
  }

  @Delete('templates/:id')
  @HttpCode(204)
  @RequirePermission('audit', 'configure', 'organisation')
  async archiveTemplate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.templates.archive(user, id);
  }

  // Audits
  @Get()
  @RequirePermission('audit', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListAuditsDto) {
    return this.audits.list(user, query);
  }

  @Post()
  @RequirePermission('audit', 'create')
  schedule(@CurrentUser() user: RequestUser, @Body() dto: ScheduleAuditDto) {
    return this.audits.schedule(user, dto);
  }

  @Get('role-holders')
  @RequirePermission('audit', 'create')
  roleHolders(@CurrentUser() user: RequestUser, @Query() query: AuditRoleHoldersQueryDto) {
    return this.roleHolderLookup.holders(user, query.roleId, query.careHomeIds.split(',').map((entry) => entry.trim()).filter(Boolean));
  }

  @Get(':id')
  @RequirePermission('audit', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.audits.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('audit', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateAuditDto) {
    return this.audits.update(user, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermission('audit', 'edit')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CancelAuditDto) {
    return this.audits.cancel(user, id, dto);
  }

  @Post(':id/retake')
  @RequirePermission('audit', 'create')
  retake(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: FollowUpAuditDto) {
    return this.audits.retake(user, id, dto);
  }

  @Post(':id/schedule-next')
  @RequirePermission('audit', 'create')
  scheduleNext(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: FollowUpAuditDto) {
    return this.audits.scheduleNextRound(user, id, dto);
  }

  @Put(':id/answers')
  @RequirePermission('audit', 'submit')
  saveAnswers(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveAnswersDto) {
    return this.audits.saveAnswers(user, id, dto);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @RequirePermission('audit', 'submit')
  submit(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveAnswersDto) {
    return this.audits.submit(user, id, dto);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @RequirePermission('audit', 'approve')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAuditDto) {
    return this.audits.approve(user, id, dto);
  }

  @Post(':id/return')
  @HttpCode(200)
  @RequirePermission('audit', 'reject')
  returnAudit(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideAuditDto) {
    return this.audits.returnAudit(user, id, dto);
  }

  @Get(':id/report')
  @RequirePermission('audit', 'view')
  async report(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    const { fileName, content } = await this.audits.report(user, id);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.end(content);
  }

  @Get(':id/activity')
  @RequirePermission('audit', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.audits.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('audit', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.audits.addComment(user, id, dto.body);
  }
}
