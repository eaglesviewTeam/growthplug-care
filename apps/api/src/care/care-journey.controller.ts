import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareJourneyService } from './care-journey.service';
import { CareMedicalService } from './care-medical.service';
import { CareMedicationRegisterService } from './care-medication-register.service';
import { ListMedicationsDto } from './dto/medication-register.dto';
import { DecideCareResponseDto, DiagnosisDto, MedicationDto, SetResidentFormDto, StopMedicationDto, SubmitCareResponseDto } from './dto/care-journey.dto';

/** The care journey of one resident. Services narrow every route to residents the person may work with. */
@Controller('care')
export class CareJourneyController {
  constructor(
    private readonly journeys: CareJourneyService,
    private readonly medical: CareMedicalService,
    private readonly medicationRegister: CareMedicationRegisterService,
  ) {}

  @Get('medications')
  @RequirePermission('clinical', 'view')
  medications(@CurrentUser() user: RequestUser, @Query() query: ListMedicationsDto) {
    return this.medicationRegister.list(user, query);
  }

  @Get('residents/:residentId/journey')
  @RequirePermission('clinical', 'view')
  journey(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string) {
    return this.journeys.journey(user, residentId);
  }

  @Put('residents/:residentId/forms/:formKey')
  @RequirePermission('clinical', 'edit')
  setApplies(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Param('formKey') formKey: string, @Body() dto: SetResidentFormDto) {
    return this.journeys.setApplies(user, residentId, formKey, dto.applies);
  }

  @Get('residents/:residentId/forms/:formKey')
  @RequirePermission('clinical', 'create')
  sheet(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Param('formKey') formKey: string) {
    return this.journeys.sheet(user, residentId, formKey);
  }

  @Post('residents/:residentId/forms/:formKey/responses')
  @RequirePermission('clinical', 'create')
  submit(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Param('formKey') formKey: string, @Body() dto: SubmitCareResponseDto) {
    return this.journeys.submit(user, residentId, formKey, dto.answers);
  }

  @Get('responses/:id')
  @RequirePermission('clinical', 'view')
  response(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.journeys.response(user, id);
  }

  @Post('responses/:id/decide')
  @HttpCode(200)
  @RequirePermission('clinical', 'approve')
  decide(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: DecideCareResponseDto) {
    return this.journeys.decide(user, id, dto);
  }

  @Post('residents/:residentId/diagnoses')
  @RequirePermission('clinical', 'edit')
  addDiagnosis(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Body() dto: DiagnosisDto) {
    return this.medical.saveDiagnosis(user, residentId, dto);
  }

  @Patch('residents/:residentId/diagnoses/:id')
  @RequirePermission('clinical', 'edit')
  updateDiagnosis(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Param('id') id: string, @Body() dto: DiagnosisDto) {
    return this.medical.saveDiagnosis(user, residentId, dto, id);
  }

  @Post('residents/:residentId/medications')
  @RequirePermission('clinical', 'edit')
  addMedication(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Body() dto: MedicationDto) {
    return this.medical.addMedication(user, residentId, dto);
  }

  @Post('residents/:residentId/medications/:id/stop')
  @HttpCode(200)
  @RequirePermission('clinical', 'edit')
  stopMedication(@CurrentUser() user: RequestUser, @Param('residentId') residentId: string, @Param('id') id: string, @Body() dto: StopMedicationDto) {
    return this.medical.stopMedication(user, residentId, id, dto.reason);
  }
}
