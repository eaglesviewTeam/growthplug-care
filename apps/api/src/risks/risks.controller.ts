import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { ChangeRiskStatusDto, CreateRiskDto, HeatMapQueryDto, ListRisksDto, MarkReviewedDto, SaveScoringModelDto, UpdateRiskDto } from './dto/risk.dto';
import { CreateRiskCategoryDto, DuplicateRiskDto, LinkRiskActionDto, RiskCategoryQueryDto } from './dto/risk-category.dto';
import { RiskCategoriesService } from './risk-categories.service';
import { RiskHeatMapService } from './risk-heat-map.service';
import { RiskLifecycleService } from './risk-lifecycle.service';
import { RiskScoringModelService } from './risk-scoring-model.service';
import { RisksService } from './risks.service';

@Controller('risks')
export class RisksController {
  constructor(
    private readonly risks: RisksService,
    private readonly lifecycle: RiskLifecycleService,
    private readonly heatMap: RiskHeatMapService,
    private readonly scoringModel: RiskScoringModelService,
    private readonly categories: RiskCategoriesService,
  ) {}

  // Fixed paths are declared first so they are never read as a risk id.
  @Get('scoring-model')
  @RequirePermission('risk', 'view')
  model(@CurrentUser() user: RequestUser) {
    return this.scoringModel.view(user.organisationId);
  }

  @Put('scoring-model')
  @RequirePermission('risk', 'configure', 'organisation')
  saveModel(@CurrentUser() user: RequestUser, @Body() dto: SaveScoringModelDto) {
    return this.scoringModel.save(user, dto);
  }

  @Post('recalculate')
  @HttpCode(200)
  @RequirePermission('risk', 'configure', 'organisation')
  recalculate(@CurrentUser() user: RequestUser) {
    return this.scoringModel.recalculate(user);
  }

  @Get('categories')
  @RequirePermission('risk', 'view')
  categoryList(@CurrentUser() user: RequestUser, @Query() query: RiskCategoryQueryDto) {
    return this.categories.list(user, query.careHomeId);
  }

  @Post('categories')
  @RequirePermission('risk', 'configure')
  addCategory(@CurrentUser() user: RequestUser, @Body() dto: CreateRiskCategoryDto) {
    return this.categories.add(user, dto);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  @RequirePermission('risk', 'configure')
  async removeCategory(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.categories.remove(user, id);
  }

  @Get('heat-map')
  @RequirePermission('risk', 'view')
  heatMapOf(@CurrentUser() user: RequestUser, @Query() query: HeatMapQueryDto) {
    return this.heatMap.build(user, query);
  }

  @Get('stats')
  @RequirePermission('risk', 'view')
  stats(@CurrentUser() user: RequestUser) {
    const homes = user.access.organisation.includes('risk:view') ? user.access.allHomeIds : Object.entries(user.access.homes).filter(([, keys]) => keys.includes('risk:view')).map(([homeId]) => homeId);
    return this.risks.stats(user, homes);
  }

  @Get()
  @RequirePermission('risk', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListRisksDto) {
    return this.risks.list(user, query);
  }

  @Post()
  @RequirePermission('risk', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateRiskDto) {
    return this.risks.create(user, dto);
  }

  @Get(':id')
  @RequirePermission('risk', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.risks.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('risk', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRiskDto) {
    return this.risks.update(user, id, dto);
  }

  @Post(':id/review')
  @HttpCode(200)
  @RequirePermission('risk', 'edit')
  review(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: MarkReviewedDto) {
    return this.lifecycle.markReviewed(user, id, dto);
  }

  @Post(':id/status')
  @HttpCode(200)
  @RequirePermission('risk', 'edit')
  status(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ChangeRiskStatusDto) {
    return this.lifecycle.changeStatus(user, id, dto);
  }

  @Post(':id/duplicate')
  @RequirePermission('risk', 'create')
  duplicate(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DuplicateRiskDto) {
    return this.risks.duplicate(user, id, dto.careHomeId);
  }

  @Post(':id/actions/link')
  @HttpCode(200)
  @RequirePermission('risk', 'edit')
  linkAction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: LinkRiskActionDto) {
    return this.risks.linkAction(user, id, dto.actionId);
  }

  @Post(':id/actions/unlink')
  @HttpCode(200)
  @RequirePermission('risk', 'edit')
  unlinkAction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: LinkRiskActionDto) {
    return this.risks.unlinkAction(user, id, dto.actionId);
  }

  @Get(':id/activity')
  @RequirePermission('risk', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.risks.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('risk', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.risks.addComment(user, id, dto.body);
  }
}
