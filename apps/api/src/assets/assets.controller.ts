import { Body, Controller, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { AssetsService } from './assets.service';
import { ChangeAssetStatusDto, CreateAssetDto, ListAssetsDto, UpdateAssetDto } from './dto/asset.dto';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  // Fixed paths are declared before ":id" so "export" is never read as an asset id.
  @Get('export')
  @RequirePermission('asset', 'export')
  async export(@CurrentUser() user: RequestUser, @Query() query: ListAssetsDto, @Res() response: Response) {
    const { fileName, content } = await this.assets.exportCsv(user, query);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.end(content);
  }

  @Get('stats')
  @RequirePermission('asset', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.assets.stats(user, user.access.allHomeIds.length ? user.access.allHomeIds : Object.keys(user.access.homes));
  }

  @Get()
  @RequirePermission('asset', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListAssetsDto) {
    return this.assets.list(user, query);
  }

  @Post()
  @RequirePermission('asset', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateAssetDto) {
    return this.assets.create(user, dto);
  }

  @Get(':id')
  @RequirePermission('asset', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assets.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('asset', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateAssetDto) {
    return this.assets.update(user, id, dto);
  }

  /** Retiring or disposing of an asset needs the archive permission, which the service checks. */
  @Post(':id/status')
  @RequirePermission('asset', 'edit')
  changeStatus(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ChangeAssetStatusDto) {
    return this.assets.changeStatus(user, id, dto);
  }

  @Get(':id/activity')
  @RequirePermission('asset', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.assets.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('asset', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.assets.addComment(user, id, dto.body);
  }
}
