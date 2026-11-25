import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { homeScopeFor, type RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { BusinessBudgetsService } from './business-budgets.service';
import { BusinessContractsService } from './business-contracts.service';
import { BusinessItAssetsService } from './business-it-assets.service';
import { BusinessLicencesService } from './business-licences.service';
import { BusinessService } from './business.service';
import {
  ListBudgetsDto,
  ListContractsDto,
  ListItAssetsDto,
  ListLicencesDto,
  OverviewQueryDto,
  RefreshActualsDto,
  SaveBudgetDto,
  SaveContractDto,
  SaveLicenceDto,
  TerminateContractDto,
  UpdateBudgetDto,
  UpdateContractDto,
  UpdateLicenceDto,
} from './dto/business.dto';

@Controller('business')
export class BusinessController {
  constructor(
    private readonly business: BusinessService,
    private readonly budgets: BusinessBudgetsService,
    private readonly contracts: BusinessContractsService,
    private readonly licences: BusinessLicencesService,
    private readonly itAssets: BusinessItAssetsService,
  ) {}

  @Get('stats')
  @RequirePermission('business', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.business.stats(user, homeScopeFor(user.access, 'business:view').homeIds);
  }

  @Get('overview')
  @RequirePermission('business', 'view')
  overview(@CurrentUser() user: RequestUser, @Query() query: OverviewQueryDto) {
    return this.business.overview(user, query);
  }

  // Budgets. The fixed path comes before :id.
  @Post('budgets/refresh-from-procurement')
  @HttpCode(200)
  @RequirePermission('business', 'edit')
  refreshBudgets(@CurrentUser() user: RequestUser, @Body() dto: RefreshActualsDto) {
    return this.budgets.refreshFromProcurement(user, dto);
  }

  @Get('budgets')
  @RequirePermission('business', 'view')
  listBudgets(@CurrentUser() user: RequestUser, @Query() query: ListBudgetsDto) {
    return this.budgets.list(user, query);
  }

  @Post('budgets')
  @RequirePermission('business', 'edit')
  createBudget(@CurrentUser() user: RequestUser, @Body() dto: SaveBudgetDto) {
    return this.budgets.create(user, dto);
  }

  @Patch('budgets/:id')
  @RequirePermission('business', 'edit')
  updateBudget(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgets.update(user, id, dto);
  }

  @Delete('budgets/:id')
  @HttpCode(204)
  @RequirePermission('business', 'edit')
  async deleteBudget(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.budgets.remove(user, id);
  }

  // Contracts
  @Get('contracts')
  @RequirePermission('business', 'view')
  listContracts(@CurrentUser() user: RequestUser, @Query() query: ListContractsDto) {
    return this.contracts.list(user, query);
  }

  @Post('contracts')
  @RequirePermission('business', 'create')
  createContract(@CurrentUser() user: RequestUser, @Body() dto: SaveContractDto) {
    return this.contracts.create(user, dto);
  }

  @Get('contracts/:id')
  @RequirePermission('business', 'view')
  contract(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.contracts.get(user, id);
  }

  @Patch('contracts/:id')
  @RequirePermission('business', 'edit')
  updateContract(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateContractDto) {
    return this.contracts.update(user, id, dto);
  }

  @Post('contracts/:id/terminate')
  @HttpCode(200)
  @RequirePermission('business', 'edit')
  terminateContract(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: TerminateContractDto) {
    return this.contracts.terminate(user, id, dto);
  }

  @Get('contracts/:id/activity')
  @RequirePermission('business', 'view')
  contractActivity(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.contracts.activityFor(user, id);
  }

  @Post('contracts/:id/activity')
  @RequirePermission('business', 'view')
  addContractComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.contracts.addComment(user, id, dto.body);
  }

  // Licences
  @Get('licences')
  @RequirePermission('business', 'view')
  listLicences(@CurrentUser() user: RequestUser, @Query() query: ListLicencesDto) {
    return this.licences.list(user, query);
  }

  @Post('licences')
  @RequirePermission('business', 'create')
  createLicence(@CurrentUser() user: RequestUser, @Body() dto: SaveLicenceDto) {
    return this.licences.create(user, dto);
  }

  @Patch('licences/:id')
  @RequirePermission('business', 'edit')
  updateLicence(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateLicenceDto) {
    return this.licences.update(user, id, dto);
  }

  @Delete('licences/:id')
  @HttpCode(204)
  @RequirePermission('business', 'edit')
  async cancelLicence(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.licences.cancel(user, id);
  }

  // IT equipment from the asset register
  @Get('it-assets')
  @RequirePermission('business', 'view')
  listItAssets(@CurrentUser() user: RequestUser, @Query() query: ListItAssetsDto) {
    return this.itAssets.list(user, query);
  }
}
