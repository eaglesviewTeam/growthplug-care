import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareStaffFormsService } from './care-staff-forms.service';
import { SubmitStaffFormDto } from './dto/care-form-assignment.dto';

/** Forms for staff, filled in by the person they are assigned to. */
@Controller('care/staff-forms')
export class CareStaffFormsController {
  constructor(private readonly staffForms: CareStaffFormsService) {}

  @Get('mine')
  @RequirePermission('clinical', 'create')
  mine(@CurrentUser() user: RequestUser) {
    return this.staffForms.mine(user);
  }

  @Get(':assignmentId/sheet')
  @RequirePermission('clinical', 'create')
  sheet(@CurrentUser() user: RequestUser, @Param('assignmentId') assignmentId: string) {
    return this.staffForms.sheet(user, assignmentId);
  }

  @Post(':assignmentId/responses')
  @RequirePermission('clinical', 'create')
  submit(@CurrentUser() user: RequestUser, @Param('assignmentId') assignmentId: string, @Body() dto: SubmitStaffFormDto) {
    return this.staffForms.submit(user, assignmentId, dto.answers);
  }
}
