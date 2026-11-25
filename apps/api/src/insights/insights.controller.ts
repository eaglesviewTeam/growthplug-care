import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { BenchmarkService } from './benchmark.service';
import { AcceptRiskDto, BenchmarkQueryDto, ConvertToActionDto, DismissInsightDto, ListInsightsDto } from './dto/insight.dto';
import { InsightsService } from './insights.service';
import { PortfolioService } from './portfolio.service';

@Controller('insights')
export class InsightsController {
  constructor(
    private readonly insights: InsightsService,
    private readonly benchmarks: BenchmarkService,
    private readonly portfolio: PortfolioService,
  ) {}

  // Fixed paths are declared before :id so they are never read as an insight id.
  @Get('stats')
  @RequirePermission('insight', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.insights.statsForUser(user);
  }

  @Get('benchmarks')
  @RequirePermission('insight', 'view')
  benchmark(@CurrentUser() user: RequestUser, @Query() query: BenchmarkQueryDto) {
    return this.benchmarks.query(user, query);
  }

  @Post('benchmarks/refresh')
  @HttpCode(200)
  @RequirePermission('insight', 'configure', 'organisation')
  refreshBenchmarks(@CurrentUser() user: RequestUser) {
    return this.benchmarks.refreshOnDemand(user);
  }

  @Get('portfolio')
  @RequirePermission('insight', 'view')
  portfolioView(@CurrentUser() user: RequestUser) {
    return this.portfolio.get(user);
  }

  @Post('generate')
  @HttpCode(200)
  @RequirePermission('insight', 'configure', 'organisation')
  generate(@CurrentUser() user: RequestUser) {
    return this.insights.generateOnDemand(user);
  }

  @Get()
  @RequirePermission('insight', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListInsightsDto) {
    return this.insights.list(user, query);
  }

  @Get(':id')
  @RequirePermission('insight', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.insights.get(user, id);
  }

  @Post(':id/acknowledge')
  @HttpCode(200)
  @RequirePermission('insight', 'view')
  acknowledge(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.insights.acknowledge(user, id);
  }

  @Post(':id/dismiss')
  @HttpCode(200)
  @RequirePermission('insight', 'edit')
  dismiss(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DismissInsightDto) {
    return this.insights.dismiss(user, id, dto);
  }

  @Post(':id/convert-to-action')
  @RequirePermission('correctiveAction', 'create')
  convertToAction(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ConvertToActionDto) {
    return this.insights.convertToAction(user, id, dto);
  }

  @Post(':id/accept-risk')
  @RequirePermission('risk', 'create')
  acceptRisk(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AcceptRiskDto) {
    return this.insights.acceptRisk(user, id, dto);
  }

  @Get(':id/activity')
  @RequirePermission('insight', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.insights.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('insight', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.insights.addComment(user, id, dto.body);
  }
}
