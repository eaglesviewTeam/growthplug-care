import type { RotaOverviewRole, RotaOverviewShift } from '@growthplug-care/shared-types';

export type ShiftOverviewLayout = 'list' | 'calendar';

export interface ShiftOverviewShiftsProps {
  shifts: RotaOverviewShift[];
  layout: ShiftOverviewLayout;
}

export interface ShiftOverviewRolesProps {
  roles: RotaOverviewRole[];
}

export type ScheduleSetupTab = 'staffing' | 'templates' | 'rules' | 'planning';
