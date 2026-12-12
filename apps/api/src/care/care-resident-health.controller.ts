import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareResidentHealthService } from './care-resident-health.service';
import { CreateAppointmentDto, CreateCareNoteDto, ListAppointmentsDto, ListCareNotesDto, ListContactsDto, UpdateAppointmentDto } from './dto/resident-health.dto';

/** Appointments, care notes and contacts across residents. Each route also checks the person's access to the home inside the service. */
@Controller('care/health')
export class CareResidentHealthController {
  constructor(private readonly health: CareResidentHealthService) {}

  @Get('appointments')
  @RequirePermission('clinical', 'view')
  appointments(@CurrentUser() user: RequestUser, @Query() query: ListAppointmentsDto) {
    return this.health.appointments(user, query);
  }

  @Post('appointments')
  @RequirePermission('clinical', 'create')
  createAppointment(@CurrentUser() user: RequestUser, @Body() dto: CreateAppointmentDto) {
    return this.health.createAppointment(user, dto);
  }

  @Patch('appointments/:id')
  @RequirePermission('clinical', 'create')
  updateAppointment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateAppointmentDto) {
    return this.health.updateAppointment(user, id, dto);
  }

  @Get('notes')
  @RequirePermission('clinical', 'view')
  notes(@CurrentUser() user: RequestUser, @Query() query: ListCareNotesDto) {
    return this.health.notes(user, query);
  }

  @Post('notes')
  @RequirePermission('clinical', 'create')
  addNote(@CurrentUser() user: RequestUser, @Body() dto: CreateCareNoteDto) {
    return this.health.addNote(user, dto);
  }

  @Get('contacts')
  @RequirePermission('resident', 'view')
  contacts(@CurrentUser() user: RequestUser, @Query() query: ListContactsDto) {
    return this.health.contacts(user, query);
  }
}
