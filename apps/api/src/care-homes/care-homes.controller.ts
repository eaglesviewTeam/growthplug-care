import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareHomeBuddyNotesService } from './care-home-buddy-notes.service';
import { CareHomesService } from './care-homes.service';
import { CqcRegisterService } from './cqc-register.service';
import { AddBuddyNoteDto } from './dto/care-home-extras.dto';
import { CreateCareHomeDto, ListCareHomesDto, UpdateCareHomeDto } from './dto/care-home.dto';

@Controller('care-homes')
export class CareHomesController {
  constructor(
    private readonly careHomes: CareHomesService,
    private readonly buddyNotes: CareHomeBuddyNotesService,
    private readonly cqcRegister: CqcRegisterService,
  ) {}

  @Get()
  @RequirePermission('careHome', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListCareHomesDto) {
    return this.careHomes.list(user, query);
  }

  @Get(':id')
  @RequirePermission('careHome', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.careHomes.get(user, id);
  }

  /** The home's published CQC reports, read from the CQC register. */
  @Get(':id/cqc-reports')
  @RequirePermission('compliance', 'view')
  async cqcReports(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.cqcRegister.timeline(await this.careHomes.forCqcTimeline(user, id));
  }

  @Get(':id/buddy-notes')
  @RequirePermission('careHome', 'view')
  buddyNoteList(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.buddyNotes.list(user, id);
  }

  @Post(':id/buddy-notes')
  @RequirePermission('careHome', 'edit')
  addBuddyNote(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddBuddyNoteDto) {
    return this.buddyNotes.add(user, id, dto);
  }

  @Delete(':id/buddy-notes/:noteId')
  @HttpCode(204)
  @RequirePermission('careHome', 'edit')
  async removeBuddyNote(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('noteId') noteId: string) {
    await this.buddyNotes.remove(user, id, noteId);
  }

  @Post()
  @RequirePermission('careHome', 'create', 'organisation')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCareHomeDto) {
    return this.careHomes.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('careHome', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCareHomeDto) {
    return this.careHomes.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('careHome', 'archive', 'organisation')
  async archive(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.careHomes.archive(user, id);
  }
}
