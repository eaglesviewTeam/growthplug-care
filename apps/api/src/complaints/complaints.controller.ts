import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { ComplaintWorkflowService } from './complaint-workflow.service';
import { ComplaintsService } from './complaints.service';
import {
  AcknowledgeComplaintDto,
  AddCommunicationDto,
  AssignComplaintDto,
  CloseComplaintDto,
  CreateComplaintDto,
  ListComplaintsDto,
  ReopenComplaintDto,
  RespondComplaintDto,
  ResolveComplaintDto,
  SatisfactionDto,
  StartInvestigationDto,
  UpdateComplaintDto,
} from './dto/complaint.dto';

@Controller('complaints')
export class ComplaintsController {
  constructor(
    private readonly complaints: ComplaintsService,
    private readonly workflow: ComplaintWorkflowService,
  ) {}

  @Get()
  @RequirePermission('complaint', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListComplaintsDto) {
    return this.complaints.list(user, query);
  }

  /** Logging does not need view access, so frontline staff can raise a complaint without reading the others. */
  @Post()
  @RequirePermission('complaint', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateComplaintDto) {
    return this.complaints.create(user, dto);
  }

  @Get(':id')
  @RequirePermission('complaint', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.complaints.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('complaint', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateComplaintDto) {
    return this.complaints.update(user, id, dto);
  }

  @Post(':id/acknowledge')
  @HttpCode(200)
  @RequirePermission('complaint', 'edit')
  acknowledge(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AcknowledgeComplaintDto) {
    return this.workflow.acknowledge(user, id, dto);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @RequirePermission('complaint', 'assign')
  assign(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AssignComplaintDto) {
    return this.workflow.assign(user, id, dto);
  }

  @Post(':id/investigate')
  @HttpCode(200)
  @RequirePermission('complaint', 'edit')
  investigate(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: StartInvestigationDto) {
    return this.workflow.startInvestigation(user, id, dto);
  }

  @Post(':id/respond')
  @HttpCode(200)
  @RequirePermission('complaint', 'edit')
  respond(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RespondComplaintDto) {
    return this.workflow.respond(user, id, dto);
  }

  @Post(':id/resolve')
  @HttpCode(200)
  @RequirePermission('complaint', 'edit')
  resolve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ResolveComplaintDto) {
    return this.workflow.resolve(user, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @RequirePermission('complaint', 'close')
  close(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CloseComplaintDto) {
    return this.workflow.close(user, id, dto);
  }

  /** Either close or edit lets someone reopen; the service checks which the user holds in this home. */
  @Post(':id/reopen')
  @HttpCode(200)
  @RequirePermission('complaint', 'view')
  reopen(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReopenComplaintDto) {
    return this.workflow.reopen(user, id, dto);
  }

  @Post(':id/communications')
  @RequirePermission('complaint', 'edit')
  addCommunication(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommunicationDto) {
    return this.workflow.addCommunication(user, id, dto);
  }

  @Post(':id/satisfaction')
  @HttpCode(200)
  @RequirePermission('complaint', 'view')
  satisfaction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SatisfactionDto) {
    return this.workflow.recordSatisfaction(user, id, dto);
  }

  @Get(':id/activity')
  @RequirePermission('complaint', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.complaints.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('complaint', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.complaints.addComment(user, id, dto.body);
  }
}
