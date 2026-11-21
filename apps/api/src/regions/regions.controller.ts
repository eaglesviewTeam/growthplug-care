import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import { CreateRegionDto, UpdateRegionDto } from './dto/region.dto';
import { RegionsService } from './regions.service';

@Controller('regions')
export class RegionsController {
  constructor(private readonly regions: RegionsService) {}

  @Get()
  @RequirePermission('region', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: PaginationOptionsDto) {
    return this.regions.list(user, query);
  }

  @Post()
  @RequirePermission('region', 'create', 'organisation')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateRegionDto) {
    return this.regions.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('region', 'edit', 'organisation')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateRegionDto) {
    return this.regions.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('region', 'archive', 'organisation')
  async archive(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.regions.archive(user, id);
  }
}
