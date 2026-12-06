import type { CareActivityToday } from '@growthplug-care/shared-types';

export interface LogActivityPanelProps {
  activity: CareActivityToday;
  residentName: string;
  residentId: string;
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

export interface NoteAssistProps {
  text: string;
  residentId?: string;
  maximumLength?: number;
  onAccept: (text: string) => void;
}
