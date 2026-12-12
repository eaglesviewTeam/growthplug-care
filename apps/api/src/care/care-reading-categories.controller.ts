import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareReadingCategoriesService } from './care-reading-categories.service';
import { CreateReadingCategoryDto, UpdateReadingCategoryDto } from './dto/reading-category.dto';

/** The home's own kinds of reading. Carers who record readings can see them; changing them needs clinical:configure. */
@Controller('care/reading-categories')
export class CareReadingCategoriesController {
  constructor(private readonly categories: CareReadingCategoriesService) {}

  @Get()
  @RequirePermission('clinical', 'create')
  list(@CurrentUser() user: RequestUser, @Query('careHomeId') careHomeId?: string) {
    return this.categories.list(user, careHomeId);
  }

  @Post()
  @RequirePermission('clinical', 'configure')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateReadingCategoryDto) {
    return this.categories.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('clinical', 'configure')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateReadingCategoryDto) {
    return this.categories.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('clinical', 'configure')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.categories.remove(user, id);
  }
}
