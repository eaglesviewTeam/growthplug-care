import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CateringService } from './catering.service';
import { DietaryService } from './dietary.service';
import {
  CreateMenuDto,
  ListDietaryDto,
  ListKitchenChecksDto,
  ListMenusDto,
  RecordKitchenCheckDto,
  SaveDietaryProfileDto,
  SaveMenuItemsDto,
  ScheduleQueryDto,
  UpdateMenuDto,
} from './dto/catering.dto';
import { KitchenChecksService } from './kitchen-checks.service';
import { MealPlanService } from './meal-plan.service';
import { MenusService } from './menus.service';

/** Static paths (stats, schedule, dietary, kitchen-checks) come before the menu ids. */
@Controller('catering')
export class CateringController {
  constructor(
    private readonly catering: CateringService,
    private readonly dietary: DietaryService,
    private readonly plan: MealPlanService,
    private readonly menus: MenusService,
    private readonly checks: KitchenChecksService,
  ) {}

  @Get('stats')
  @RequirePermission('catering', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.catering.statsForUser(user);
  }

  @Get('schedule')
  @RequirePermission('catering', 'view')
  schedule(@CurrentUser() user: RequestUser, @Query() query: ScheduleQueryDto) {
    return this.plan.schedule(user, query);
  }

  // ── dietary profiles ──────────────────────────────────────────────────────
  @Get('dietary')
  @RequirePermission('catering', 'view')
  listDietary(@CurrentUser() user: RequestUser, @Query() query: ListDietaryDto) {
    return this.dietary.list(user, query);
  }

  @Get('dietary/:residentId')
  @RequirePermission('catering', 'view')
  dietaryProfile(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string) {
    return this.dietary.get(user, residentId);
  }

  /** Kitchen managers (catering:edit) and resident managers (resident:edit) can both save; the service checks either. */
  @Put('dietary/:residentId')
  saveDietaryProfile(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Body() dto: SaveDietaryProfileDto) {
    return this.dietary.save(user, residentId, dto);
  }

  // ── kitchen checks ────────────────────────────────────────────────────────
  @Get('kitchen-checks')
  @RequirePermission('catering', 'view')
  listKitchenChecks(@CurrentUser() user: RequestUser, @Query() query: ListKitchenChecksDto) {
    return this.checks.list(user, query);
  }

  @Post('kitchen-checks')
  @RequirePermission('catering', 'create')
  recordKitchenCheck(@CurrentUser() user: RequestUser, @Body() dto: RecordKitchenCheckDto) {
    return this.checks.record(user, dto);
  }

  // ── menus ─────────────────────────────────────────────────────────────────
  @Get('menus')
  @RequirePermission('catering', 'view')
  listMenus(@CurrentUser() user: RequestUser, @Query() query: ListMenusDto) {
    return this.menus.list(user, query);
  }

  @Post('menus')
  @RequirePermission('catering', 'create')
  createMenu(@CurrentUser() user: RequestUser, @Body() dto: CreateMenuDto) {
    return this.menus.create(user, dto);
  }

  @Get('menus/:id')
  @RequirePermission('catering', 'view')
  menu(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.menus.get(user, id);
  }

  @Patch('menus/:id')
  @RequirePermission('catering', 'edit')
  updateMenu(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateMenuDto) {
    return this.menus.update(user, id, dto);
  }

  @Put('menus/:id/items')
  @RequirePermission('catering', 'edit')
  saveItems(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveMenuItemsDto) {
    return this.menus.saveItems(user, id, dto);
  }

  @Post('menus/:id/publish')
  @HttpCode(200)
  @RequirePermission('catering', 'publish')
  publish(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.menus.publish(user, id);
  }

  @Post('menus/:id/archive')
  @HttpCode(200)
  @RequirePermission('catering', 'publish')
  archive(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.menus.archive(user, id);
  }

  @Get('menus/:id/conflicts')
  @RequirePermission('catering', 'view')
  conflicts(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.plan.menuConflicts(user, id);
  }
}
