import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import {
  CancelDto,
  CreateOrderDto,
  DecideRequestDto,
  ListOrdersDto,
  ListRequestsDto,
  ListSuppliersDto,
  ReceiveGoodsDto,
  RejectRequestDto,
  SaveRequestDto,
  SaveSupplierDto,
  SendOrderDto,
  SpendQueryDto,
  SuspendSupplierDto,
  UpdateOrderDto,
  UpdateRequestDto,
  UpdateSupplierDto,
} from './dto/procurement.dto';
import { ProcurementOrdersService } from './procurement-orders.service';
import { ProcurementRequestsService } from './procurement-requests.service';
import { ProcurementSpendService } from './procurement-spend.service';
import { ProcurementSuppliersService } from './procurement-suppliers.service';
import { ProcurementService } from './procurement.service';
import { requestHomeIds } from './helpers/stats-scope.helper';

@Controller('procurement')
export class ProcurementController {
  constructor(
    private readonly procurement: ProcurementService,
    private readonly spend: ProcurementSpendService,
    private readonly suppliers: ProcurementSuppliersService,
    private readonly requests: ProcurementRequestsService,
    private readonly orders: ProcurementOrdersService,
  ) {}

  // Overview
  @Get('stats')
  @RequirePermission('procurement', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.procurement.stats(user, requestHomeIds(user));
  }

  @Get('spend')
  @RequirePermission('procurement', 'view')
  spendSummary(@CurrentUser() user: RequestUser, @Query() query: SpendQueryDto) {
    return this.spend.spend(user, query);
  }

  // Suppliers
  @Get('suppliers')
  @RequirePermission('procurement', 'view')
  listSuppliers(@CurrentUser() user: RequestUser, @Query() query: ListSuppliersDto) {
    return this.suppliers.list(user, query);
  }

  @Post('suppliers')
  @RequirePermission('procurement', 'create')
  createSupplier(@CurrentUser() user: RequestUser, @Body() dto: SaveSupplierDto) {
    return this.suppliers.create(user, dto);
  }

  @Get('suppliers/:id')
  @RequirePermission('procurement', 'view')
  supplier(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.suppliers.get(user, id);
  }

  @Patch('suppliers/:id')
  @RequirePermission('procurement', 'edit')
  updateSupplier(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliers.update(user, id, dto);
  }

  @Post('suppliers/:id/approve')
  @HttpCode(200)
  @RequirePermission('procurement', 'approve')
  approveSupplier(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.suppliers.approve(user, id);
  }

  @Post('suppliers/:id/suspend')
  @HttpCode(200)
  @RequirePermission('procurement', 'approve')
  suspendSupplier(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SuspendSupplierDto) {
    return this.suppliers.suspend(user, id, dto);
  }

  // Requests. Staff who can only create requests can read the ones they raised, so list and get have no single
  // permission here: the service allows people who may view or create and narrows what they see.
  @Get('requests')
  listRequests(@CurrentUser() user: RequestUser, @Query() query: ListRequestsDto) {
    return this.requests.list(user, query);
  }

  @Post('requests')
  @RequirePermission('procurement', 'create')
  createRequest(@CurrentUser() user: RequestUser, @Body() dto: SaveRequestDto) {
    return this.requests.create(user, dto);
  }

  @Get('requests/:id')
  request(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.requests.get(user, id);
  }

  @Patch('requests/:id')
  @RequirePermission('procurement', 'create')
  updateRequest(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRequestDto) {
    return this.requests.update(user, id, dto);
  }

  @Post('requests/:id/submit')
  @HttpCode(200)
  @RequirePermission('procurement', 'create')
  submitRequest(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.requests.submit(user, id);
  }

  @Post('requests/:id/approve')
  @HttpCode(200)
  @RequirePermission('procurement', 'approve')
  approveRequest(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideRequestDto) {
    return this.requests.approve(user, id, dto);
  }

  @Post('requests/:id/reject')
  @HttpCode(200)
  @RequirePermission('procurement', 'reject')
  rejectRequest(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: RejectRequestDto) {
    return this.requests.reject(user, id, dto);
  }

  @Post('requests/:id/cancel')
  @HttpCode(200)
  @RequirePermission('procurement', 'create')
  cancelRequest(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.requests.cancel(user, id, dto);
  }

  @Get('requests/:id/activity')
  requestActivity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.requests.activityFor(user, id);
  }

  @Post('requests/:id/activity')
  addRequestComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.requests.addComment(user, id, dto.body);
  }

  // Orders
  @Get('orders')
  @RequirePermission('procurement', 'view')
  listOrders(@CurrentUser() user: RequestUser, @Query() query: ListOrdersDto) {
    return this.orders.list(user, query);
  }

  @Post('orders')
  @RequirePermission('procurement', 'create')
  createOrder(@CurrentUser() user: RequestUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(user, dto);
  }

  @Get('orders/:id')
  @RequirePermission('procurement', 'view')
  order(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.orders.get(user, id);
  }

  @Patch('orders/:id')
  @RequirePermission('procurement', 'edit')
  updateOrder(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateOrderDto) {
    return this.orders.update(user, id, dto);
  }

  @Post('orders/:id/send')
  @HttpCode(200)
  @RequirePermission('procurement', 'edit')
  sendOrder(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SendOrderDto) {
    return this.orders.send(user, id, dto);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  @RequirePermission('procurement', 'edit')
  cancelOrder(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.orders.cancel(user, id, dto);
  }

  @Post('orders/:id/receive')
  @HttpCode(200)
  @RequirePermission('procurement', 'edit')
  receive(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReceiveGoodsDto) {
    return this.orders.receive(user, id, dto);
  }

  @Get('orders/:id/activity')
  @RequirePermission('procurement', 'view')
  orderActivity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.orders.activityFor(user, id);
  }

  @Post('orders/:id/activity')
  @RequirePermission('procurement', 'view')
  addOrderComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.orders.addComment(user, id, dto.body);
  }
}
