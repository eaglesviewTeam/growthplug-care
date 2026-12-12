import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareMedicationErrorsService } from './care-medication-errors.service';
import { CareMedicationStockService } from './care-medication-stock.service';
import { ListMedicationErrorsDto, ReportMedicationErrorDto, ReviewMedicationErrorDto } from './dto/medication-error.dto';
import { CreateStockDto, ListStockDto, MoveStockDto } from './dto/medication-stock.dto';

/** Stock and controlled drugs, medicine errors and GP review dates. Each route also checks the person's access to the home inside the service. */
@Controller('care/medication')
export class CareMedicationOversightController {
  constructor(
    private readonly stock: CareMedicationStockService,
    private readonly errors: CareMedicationErrorsService,
  ) {}

  @Get('stock')
  @RequirePermission('medication', 'view')
  listStock(@CurrentUser() user: RequestUser, @Query() query: ListStockDto) {
    return this.stock.list(user, query);
  }

  @Post('stock')
  @RequirePermission('medication', 'configure')
  startStock(@CurrentUser() user: RequestUser, @Body() dto: CreateStockDto) {
    return this.stock.create(user, dto);
  }

  @Get('stock/:id')
  @RequirePermission('medication', 'view')
  stockDetail(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.stock.detail(user, id);
  }

  @Post('stock/:id/movements')
  @RequirePermission('medication', 'create')
  moveStock(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: MoveStockDto) {
    return this.stock.move(user, id, dto);
  }

  @Get('errors')
  @RequirePermission('medication', 'view')
  listErrors(@CurrentUser() user: RequestUser, @Query() query: ListMedicationErrorsDto) {
    return this.errors.list(user, query);
  }

  @Post('errors')
  @RequirePermission('medication', 'create')
  reportError(@CurrentUser() user: RequestUser, @Body() dto: ReportMedicationErrorDto) {
    return this.errors.report(user, dto);
  }

  @Post('errors/:id/review')
  @RequirePermission('medication', 'approve')
  reviewError(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReviewMedicationErrorDto) {
    return this.errors.review(user, id, dto);
  }

  @Get('gp-reviews')
  @RequirePermission('medication', 'view')
  gpReviews(@CurrentUser() user: RequestUser, @Query('careHomeId') careHomeId?: string) {
    return this.errors.gpReviewOverview(user, careHomeId);
  }
}
