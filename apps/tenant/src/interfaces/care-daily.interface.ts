import type { CareActivityToday } from '@growthplug-care/shared-types';

export interface LogActivityPanelProps {
  activity: CareActivityToday;
  residentName: string;
  date: string;
  onClose: () => void;
  onSaved: () => void;
}

export interface PlanActivitiesCardProps {
  planId: string;
  editable: boolean;
}

export interface AssignPanelProps {
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}
