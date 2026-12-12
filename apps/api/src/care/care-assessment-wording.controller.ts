import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareAssessmentWordingService } from './care-assessment-wording.service';
import { SaveAssessmentWordingDto } from './dto/assessment-wording.dto';

/** Changing the words on the assessment tools needs clinical:configure. Scoring cannot be changed here. */
@Controller('care/assessment-wording')
export class CareAssessmentWordingController {
  constructor(private readonly wording: CareAssessmentWordingService) {}

  @Get()
  @RequirePermission('clinical', 'configure')
  list(@CurrentUser() user: RequestUser) {
    return this.wording.list(user);
  }

  @Put(':type')
  @RequirePermission('clinical', 'configure')
  save(@CurrentUser() user: RequestUser, @Param('type') type: string, @Body() dto: SaveAssessmentWordingDto) {
    return this.wording.save(user, type, dto);
  }

  @Delete(':type')
  @RequirePermission('clinical', 'configure')
  reset(@CurrentUser() user: RequestUser, @Param('type') type: string) {
    return this.wording.reset(user, type);
  }
}
