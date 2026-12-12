import { Body, Controller, Get, Header, Param, Post, Put, Query, StreamableFile } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareMedicationAdministrationService } from './care-medication-administration.service';
import { CareMedicationGpReviewService } from './care-medication-gp-review.service';
import { CareMedicationSchedulesService } from './care-medication-schedules.service';
import { ChartQueryDto, CorrectDoseDto, DueDosesQueryDto, ListSchedulesDto, RecordDoseDto, RecordGpReviewDto, SaveScheduleDto } from './dto/medication-administration.dto';

/** The medication record. Each route also checks the person's access to the home inside the service. */
@Controller('care/medication')
export class CareMedicationAdministrationController {
  constructor(
    private readonly administration: CareMedicationAdministrationService,
    private readonly schedules: CareMedicationSchedulesService,
    private readonly gpReviews: CareMedicationGpReviewService,
  ) {}

  @Get('due')
  @RequirePermission('medication', 'view')
  due(@CurrentUser() user: RequestUser, @Query() query: DueDosesQueryDto) {
    return this.administration.due(user, query);
  }

  @Get('witnesses')
  @RequirePermission('medication', 'create')
  witnesses(@CurrentUser() user: RequestUser, @Query('careHomeId') careHomeId: string) {
    return this.administration.witnesses(user, careHomeId);
  }

  @Get('alerts')
  @RequirePermission('medication', 'approve')
  alerts(@CurrentUser() user: RequestUser) {
    return this.administration.repeatedRefusals(user);
  }

  @Get('schedules')
  @RequirePermission('medication', 'view')
  listSchedules(@CurrentUser() user: RequestUser, @Query() query: ListSchedulesDto) {
    return this.schedules.list(user, query);
  }

  @Put('schedules')
  @RequirePermission('medication', 'configure')
  saveSchedule(@CurrentUser() user: RequestUser, @Body() dto: SaveScheduleDto) {
    return this.schedules.save(user, dto);
  }

  @Post('doses')
  @RequirePermission('medication', 'create')
  record(@CurrentUser() user: RequestUser, @Body() dto: RecordDoseDto) {
    return this.administration.record(user, dto);
  }

  @Post('doses/:id/correct')
  @RequirePermission('medication', 'approve')
  correct(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CorrectDoseDto) {
    return this.administration.correct(user, id, dto);
  }

  @Get('residents/:residentId/chart')
  @RequirePermission('medication', 'view')
  chart(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Query() query: ChartQueryDto) {
    return this.administration.chart(user, residentId, query);
  }

  @Get('residents/:residentId/gp-reviews')
  @RequirePermission('medication', 'view')
  listGpReviews(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string) {
    return this.gpReviews.list(user, residentId);
  }

  @Post('residents/:residentId/gp-reviews')
  @RequirePermission('medication', 'approve')
  recordGpReview(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Body() dto: RecordGpReviewDto) {
    return this.gpReviews.record(user, residentId, dto);
  }

  @Get('residents/:residentId/chart.pdf')
  @RequirePermission('medication', 'export')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'attachment; filename="medication-chart.pdf"')
  async chartPdf(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Query() query: ChartQueryDto) {
    return new StreamableFile(await this.administration.chartPdf(user, residentId, query));
  }
}
