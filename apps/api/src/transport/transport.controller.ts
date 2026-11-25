import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import { AddCommentDto } from '../tasks/dto/task.dto';
import {
  CancelBookingDto,
  CompleteBookingDto,
  ConfirmBookingDto,
  CreateBookingDto,
  CreateVehicleDto,
  DriversQueryDto,
  ListBookingsDto,
  ListVehiclesDto,
  RecordInspectionDto,
  StartBookingDto,
  UpdateBookingDto,
  UpdateVehicleDto,
} from './dto/transport.dto';
import { TransportBookingsService } from './transport-bookings.service';
import { TransportVehiclesService } from './transport-vehicles.service';

@Controller('transport')
export class TransportController {
  constructor(
    private readonly vehicles: TransportVehiclesService,
    private readonly bookings: TransportBookingsService,
  ) {}

  /** Who can be asked to drive. Needs the right to allocate drivers, so it is not a staff directory. */
  @Get('drivers')
  @RequirePermission('transport', 'assign')
  drivers(@CurrentUser() user: RequestUser, @Query() query: DriversQueryDto) {
    return this.bookings.drivers(user, query.careHomeId);
  }

  // Vehicles
  @Get('vehicles')
  @RequirePermission('transport', 'view')
  listVehicles(@CurrentUser() user: RequestUser, @Query() query: ListVehiclesDto) {
    return this.vehicles.list(user, query);
  }

  @Post('vehicles')
  @RequirePermission('transport', 'edit')
  createVehicle(@CurrentUser() user: RequestUser, @Body() dto: CreateVehicleDto) {
    return this.vehicles.create(user, dto);
  }

  @Get('vehicles/:id')
  @RequirePermission('transport', 'view')
  vehicle(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.vehicles.get(user, id);
  }

  @Patch('vehicles/:id')
  @RequirePermission('transport', 'edit')
  updateVehicle(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.update(user, id, dto);
  }

  @Get('vehicles/:id/inspections')
  @RequirePermission('transport', 'view')
  inspections(@CurrentUser() user: RequestUser, @Param('id') id: string, @Query() query: PaginationOptionsDto) {
    return this.vehicles.listInspections(user, id, query);
  }

  /** Anyone who may book transport may record the pre-trip check. */
  @Post('vehicles/:id/inspections')
  @RequirePermission('transport', 'create')
  recordInspection(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RecordInspectionDto) {
    return this.vehicles.recordInspection(user, id, dto);
  }

  // Bookings
  @Get('bookings')
  @RequirePermission('transport', 'view')
  listBookings(@CurrentUser() user: RequestUser, @Query() query: ListBookingsDto) {
    return this.bookings.list(user, query);
  }

  @Post('bookings')
  @RequirePermission('transport', 'create')
  requestBooking(@CurrentUser() user: RequestUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(user, dto);
  }

  @Get('bookings/:id')
  @RequirePermission('transport', 'view')
  booking(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.bookings.get(user, id);
  }

  @Patch('bookings/:id')
  @RequirePermission('transport', 'view')
  updateBooking(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateBookingDto) {
    return this.bookings.update(user, id, dto);
  }

  @Post('bookings/:id/confirm')
  @HttpCode(200)
  @RequirePermission('transport', 'assign')
  confirm(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ConfirmBookingDto) {
    return this.bookings.confirm(user, id, dto);
  }

  @Post('bookings/:id/start')
  @HttpCode(200)
  @RequirePermission('transport', 'view')
  start(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: StartBookingDto) {
    return this.bookings.start(user, id, dto);
  }

  @Post('bookings/:id/complete')
  @HttpCode(200)
  @RequirePermission('transport', 'view')
  complete(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CompleteBookingDto) {
    return this.bookings.complete(user, id, dto);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  @RequirePermission('transport', 'view')
  cancel(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CancelBookingDto) {
    return this.bookings.cancel(user, id, dto);
  }

  @Get('bookings/:id/activity')
  @RequirePermission('transport', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.bookings.comments(user, id);
  }

  @Post('bookings/:id/activity')
  @RequirePermission('transport', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.bookings.addComment(user, id, dto.body);
  }
}
