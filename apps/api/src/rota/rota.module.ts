import { Module } from '@nestjs/common';
import { RotaOverviewService } from './rota-overview.service';
import { PayrollService } from './payroll.service';
import { TimesheetSyncService } from './timesheet-sync.service';
import { TimesheetViewService } from './timesheet-view.service';
import { TimesheetsController } from './timesheets.controller';
import { TimesheetsService } from './timesheets.service';
import { AttendanceClockService } from './attendance-clock.service';
import { AttendanceManageService } from './attendance-manage.service';
import { AttendanceViewService } from './attendance-view.service';
import { AttendanceController } from './attendance.controller';
import { RotaAbsencesService } from './rota-absences.service';
import { RotaEligibilityService } from './rota-eligibility.service';
import { RotaFlagsService } from './rota-flags.service';
import { RotaHomeService } from './rota-home.service';
import { RotaRequestsService } from './rota-requests.service';
import { RotaSetupService } from './rota-setup.service';
import { RotaShiftsService } from './rota-shifts.service';
import { RotaSkillsService } from './rota-skills.service';
import { RotaStaffingController } from './rota-staffing.controller';
import { RotaViewService } from './rota-view.service';
import { RotaController } from './rota.controller';

@Module({
  controllers: [RotaController, RotaStaffingController, AttendanceController, TimesheetsController],
  providers: [RotaOverviewService, PayrollService, TimesheetSyncService, TimesheetViewService, TimesheetsService, AttendanceViewService, AttendanceClockService, AttendanceManageService, RotaShiftsService, RotaEligibilityService, RotaSkillsService, RotaViewService, RotaHomeService, RotaSetupService, RotaFlagsService, RotaAbsencesService, RotaRequestsService],
})
export class RotaModule {}
