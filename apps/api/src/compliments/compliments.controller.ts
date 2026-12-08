import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { ComplimentsService } from './compliments.service';
import { CreateComplimentDto, ListComplimentsDto, UpdateComplimentDto } from './dto/compliment.dto';

/** Compliments share the complaint permissions, as both are feedback. */
@Controller('compliments')
export class ComplimentsController {
  constructor(private readonly compliments: ComplimentsService) {}

  @Get()
  @RequirePermission('complaint', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListComplimentsDto) {
    return this.compliments.list(user, query);
  }

  @Post()
  @RequirePermission('complaint', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateComplimentDto) {
    return this.compliments.create(user, dto);
  }

  @Get(':id')
  @RequirePermission('complaint', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.compliments.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('complaint', 'edit')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateComplimentDto) {
    return this.compliments.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('complaint', 'close')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.compliments.remove(user, id);
  }
}
