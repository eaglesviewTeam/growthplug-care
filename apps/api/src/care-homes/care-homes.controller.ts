import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareHomesService } from './care-homes.service';
import { CreateCareHomeDto, ListCareHomesDto, UpdateCareHomeDto } from './dto/care-home.dto';

@Controller('care-homes')
export class CareHomesController {
  constructor(private readonly careHomes: CareHomesService) {}

  @Get()
  @RequirePermission('careHome', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListCareHomesDto) {
    return this.careHomes.list(user, query);
  }

  @Get(':id')
  @RequirePermission('careHome', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.careHomes.get(user, id);
  }

  @Post()
  @RequirePermission('careHome', 'create', 'organisation')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCareHomeDto) {
    return this.careHomes.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('careHome', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCareHomeDto) {
    return this.careHomes.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('careHome', 'archive', 'organisation')
  async archive(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.careHomes.archive(user, id);
  }
}
