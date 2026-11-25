import { Controller, Get, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { GroupDashboardService } from './group-dashboard.service';
import { GroupDashboardQueryDto } from './dto/group-dashboard.dto';
import { DashboardService } from './dashboard.service';
import { DashboardQueryDto } from './dto/dashboard.dto';

@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly group: GroupDashboardService,
  ) {}

  @Get('overview')
  @RequirePermission('dashboard', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: DashboardQueryDto) {
    return this.dashboard.overview(user, query);
  }

  /** Compares homes and regions; needs access to more than one care home. */
  @Get('group')
  @RequirePermission('dashboard', 'view')
  groupOverview(@CurrentUser() user: RequestUser, @Query() query: GroupDashboardQueryDto) {
    return this.group.overview(user, query);
  }
}
