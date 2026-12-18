import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CreateLessonDto, ListLessonsDto, UpdateLessonDto } from './dto/lesson-learned.dto';
import { LESSON_THEMES_PER_MINUTE } from './constants/lesson-themes.constants';
import { LessonsLearnedService } from './lessons-learned.service';

/** Lessons learned share the corrective action permissions, as most are written from an action. */
@Controller('lessons-learned')
export class LessonsLearnedController {
  constructor(private readonly lessons: LessonsLearnedService) {}

  @Get()
  @RequirePermission('correctiveAction', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListLessonsDto) {
    return this.lessons.list(user, query);
  }

  @Post()
  @RequirePermission('correctiveAction', 'create')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateLessonDto) {
    return this.lessons.create(user, dto);
  }

  /** AI reads the lessons this person can see and names the themes and trends. It must stay above the ':id' routes. */
  @Post('themes')
  @HttpCode(200)
  @Throttle({ default: { limit: LESSON_THEMES_PER_MINUTE, ttl: 60_000 } })
  @RequirePermission('correctiveAction', 'view')
  themes(@CurrentUser() user: RequestUser) {
    return this.lessons.themes(user);
  }

  @Get(':id')
  @RequirePermission('correctiveAction', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.lessons.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('correctiveAction', 'view')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateLessonDto) {
    return this.lessons.update(user, id, dto);
  }

  @Post(':id/share')
  @RequirePermission('correctiveAction', 'view')
  share(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.lessons.share(user, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('correctiveAction', 'view')
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.lessons.remove(user, id);
  }
}
