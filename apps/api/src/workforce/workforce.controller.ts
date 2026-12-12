import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import {
  AttachCertificateDto,
  BulkRecordTrainingDto,
  CompetencyDto,
  ListCoursesDto,
  ListOutstandingDto,
  ListWorkforceDto,
  QualificationDto,
  RecordTrainingDto,
  RegistrationDto,
  SaveCourseDto,
  StaffReviewDto,
  SummaryQueryDto,
  UpdateRegistrationDto,
} from './dto/workforce.dto';
import { WorkforceCoursesService } from './workforce-courses.service';
import { WorkforceRecordsService } from './workforce-records.service';
import { WorkforceSyncService } from './workforce-sync.service';
import { WorkforceWellbeingService } from './workforce-wellbeing.service';
import { WorkforceService } from './workforce.service';

/** Static routes are declared before `:userId` so they are never read as a person's id. */
@Controller('workforce')
export class WorkforceController {
  constructor(
    private readonly workforce: WorkforceService,
    private readonly courses: WorkforceCoursesService,
    private readonly records: WorkforceRecordsService,
    private readonly sync: WorkforceSyncService,
    private readonly wellbeing: WorkforceWellbeingService,
  ) {}

  @Get()
  @RequirePermission('workforce', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListWorkforceDto) {
    return this.workforce.list(user, query);
  }

  /** Open to every signed-in user: it only ever returns their own training. */
  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.workforce.me(user);
  }

  @Get('wellbeing')
  @RequirePermission('workforce', 'view')
  wellbeingList(@CurrentUser() user: RequestUser, @Query('careHomeId') careHomeId?: string) {
    return this.wellbeing.list(user, careHomeId);
  }

  @Get('outstanding')
  @RequirePermission('workforce', 'view')
  outstanding(@CurrentUser() user: RequestUser, @Query() query: ListOutstandingDto) {
    return this.workforce.outstanding(user, query);
  }

  @Get('summary')
  @RequirePermission('workforce', 'view')
  summary(@CurrentUser() user: RequestUser, @Query() query: SummaryQueryDto) {
    return this.workforce.summary(user, query);
  }

  @Get('stats')
  @RequirePermission('workforce', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.workforce.statsForUser(user);
  }

  @Post('sync')
  @HttpCode(200)
  @RequirePermission('workforce', 'configure', 'organisation')
  runSync(@CurrentUser() user: RequestUser) {
    return this.sync.sync(user);
  }

  // Courses
  @Get('courses')
  @RequirePermission('workforce', 'view')
  listCourses(@CurrentUser() user: RequestUser, @Query() query: ListCoursesDto) {
    return this.courses.list(user, query);
  }

  @Post('courses')
  @RequirePermission('workforce', 'configure', 'organisation')
  createCourse(@CurrentUser() user: RequestUser, @Body() dto: SaveCourseDto) {
    return this.courses.create(user, dto);
  }

  @Put('courses/:id')
  @RequirePermission('workforce', 'configure', 'organisation')
  updateCourse(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveCourseDto) {
    return this.courses.update(user, id, dto);
  }

  @Delete('courses/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'configure', 'organisation')
  async retireCourse(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.courses.retire(user, id);
  }

  // Training completions
  @Post('training-records')
  @RequirePermission('workforce', 'create')
  recordTraining(@CurrentUser() user: RequestUser, @Body() dto: RecordTrainingDto) {
    return this.records.recordTraining(user, dto);
  }

  @Post('training-records/bulk')
  @RequirePermission('workforce', 'create')
  recordForMany(@CurrentUser() user: RequestUser, @Body() dto: BulkRecordTrainingDto) {
    return this.records.recordForMany(user, dto);
  }

  @Post('training-records/:id/certificate')
  @HttpCode(200)
  @RequirePermission('workforce', 'create')
  attachCertificate(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AttachCertificateDto) {
    return this.records.attachCertificate(user, id, dto);
  }

  @Delete('training-records/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'edit')
  async removeTrainingRecord(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.records.removeTrainingRecord(user, id);
  }

  // One person
  @Get(':userId')
  @RequirePermission('workforce', 'view')
  person(@CurrentUser() user: RequestUser, @Param('userId') userId: string) {
    return this.workforce.detail(user, userId);
  }

  @Post(':userId/qualifications')
  @RequirePermission('workforce', 'create')
  addQualification(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Body() dto: QualificationDto) {
    return this.records.addQualification(user, userId, dto);
  }

  @Delete(':userId/qualifications/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'edit')
  async removeQualification(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('id') id: string) {
    await this.records.removeQualification(user, userId, id);
  }

  @Post(':userId/registrations')
  @RequirePermission('workforce', 'create')
  addRegistration(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Body() dto: RegistrationDto) {
    return this.records.addRegistration(user, userId, dto);
  }

  @Patch(':userId/registrations/:id')
  @RequirePermission('workforce', 'edit')
  updateRegistration(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('id') id: string, @Body() dto: UpdateRegistrationDto) {
    return this.records.updateRegistration(user, userId, id, dto);
  }

  @Delete(':userId/registrations/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'edit')
  async removeRegistration(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('id') id: string) {
    await this.records.removeRegistration(user, userId, id);
  }

  @Post(':userId/competencies')
  @RequirePermission('workforce', 'create')
  addCompetency(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Body() dto: CompetencyDto) {
    return this.records.addCompetency(user, userId, dto);
  }

  @Delete(':userId/competencies/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'edit')
  async removeCompetency(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('id') id: string) {
    await this.records.removeCompetency(user, userId, id);
  }

  @Post(':userId/reviews')
  @RequirePermission('workforce', 'create')
  addReview(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Body() dto: StaffReviewDto) {
    return this.records.addReview(user, userId, dto);
  }

  @Delete(':userId/reviews/:id')
  @HttpCode(204)
  @RequirePermission('workforce', 'edit')
  async removeReview(@CurrentUser() user: RequestUser, @Param('userId') userId: string, @Param('id') id: string) {
    await this.records.removeReview(user, userId, id);
  }
}
