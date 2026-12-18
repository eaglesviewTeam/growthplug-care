import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { AccountType } from '../common/decorators/account-type.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AiModelSettingsService } from './ai-model-settings.service';
import { TestAiModelDto, UpdateAiModelsDto } from './dto/ai-models.dto';

/** Which Gemini models the platform uses. Platform administrators only. */
@AccountType('admin')
@Controller('admin/platform/ai-models')
export class AiSettingsController {
  constructor(private readonly settings: AiModelSettingsService) {}

  @Get()
  view() {
    return this.settings.view();
  }

  @Put()
  update(@CurrentUser() actor: RequestUser, @Body() dto: UpdateAiModelsDto) {
    return this.settings.update(actor, dto);
  }

  @Post('test')
  @HttpCode(200)
  test(@Body() dto: TestAiModelDto) {
    return this.settings.test(dto.model);
  }
}
