import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import { AddEntryDto, ContactDto, CreateResidentDto, ListEntriesDto, ListResidentsDto, MoveRoomDto, OccupancyQueryDto, StatsQueryDto, TransitionDto, UpdateContactDto, UpdateResidentDto } from './dto/resident.dto';
import { ResidentAdmissionService } from './resident-admission.service';
import { ResidentRecordsService } from './resident-records.service';
import { ResidentRoomsService } from './resident-rooms.service';
import { ResidentsService } from './residents.service';

/**
 * Every route needs resident:view except enquiry creation, then the services check the specific permission in the
 * resident's home. Static routes come before ":id" so "stats" and "occupancy" are never read as a resident id.
 * (Rooms are in their own controller, registered first.)
 */
@Controller('residents')
export class ResidentsController {
  constructor(
    private readonly residents: ResidentsService,
    private readonly admission: ResidentAdmissionService,
    private readonly records: ResidentRecordsService,
    private readonly rooms: ResidentRoomsService,
  ) {}

  @Get()
  @RequirePermission('resident', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListResidentsDto) {
    return this.residents.list(user, query);
  }

  @Get('stats')
  @RequirePermission('resident', 'view')
  stats(@CurrentUser() user: RequestUser, @Query() query: StatsQueryDto) {
    return this.residents.statsForUser(user, query.careHomeId);
  }

  @Get('occupancy')
  @RequirePermission('resident', 'view')
  occupancy(@CurrentUser() user: RequestUser, @Query() query: OccupancyQueryDto) {
    return this.rooms.occupancy(user, query.careHomeId);
  }

  /** Recording an enquiry does not need view access, so a receptionist can log one without reading the others. */
  @Post()
  @RequirePermission('resident', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateResidentDto) {
    return this.residents.create(user, dto);
  }

  @Get(':id')
  @RequirePermission('resident', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.residents.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('resident', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateResidentDto) {
    return this.residents.update(user, id, dto);
  }

  @Post(':id/transition')
  @HttpCode(200)
  @RequirePermission('resident', 'view')
  transition(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: TransitionDto) {
    return this.admission.transition(user, id, dto);
  }

  @Post(':id/move')
  @HttpCode(200)
  @RequirePermission('resident', 'view')
  move(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: MoveRoomDto) {
    return this.admission.move(user, id, dto);
  }

  @Post(':id/contacts')
  @RequirePermission('resident', 'edit')
  addContact(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ContactDto) {
    return this.records.addContact(user, id, dto);
  }

  @Patch(':id/contacts/:contactId')
  @RequirePermission('resident', 'edit')
  updateContact(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('contactId') contactId: string, @Body() dto: UpdateContactDto) {
    return this.records.updateContact(user, id, contactId, dto);
  }

  @Delete(':id/contacts/:contactId')
  @HttpCode(204)
  @RequirePermission('resident', 'edit')
  async removeContact(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('contactId') contactId: string) {
    await this.records.removeContact(user, id, contactId);
  }

  @Get(':id/entries')
  @RequirePermission('resident', 'view')
  entries(@CurrentUser() user: RequestUser, @Param('id') id: string, @Query() query: ListEntriesDto) {
    return this.records.listEntries(user, id, query);
  }

  @Post(':id/entries')
  @RequirePermission('resident', 'edit')
  addEntry(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddEntryDto) {
    return this.records.addEntry(user, id, dto);
  }

  @Get(':id/access-history')
  @RequirePermission('resident', 'view')
  accessHistory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Query() query: PaginationOptionsDto) {
    return this.residents.accessHistory(user, id, query);
  }

  @Get(':id/activity')
  @RequirePermission('resident', 'view')
  activity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.residents.activityFor(user, id);
  }
}
