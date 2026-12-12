import type { DueDose, MedicationScheduleView } from '@growthplug-care/shared-types';

export interface RecordDosePanelProps {
  dose: DueDose;
  /** When set, the panel adds a correction to this record instead of a new one. */
  correcting?: boolean;
  canAddLateEntry: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export interface AsNeededPanelProps {
  schedule: MedicationScheduleView;
  onClose: () => void;
  onSaved: () => void;
}

export interface SchedulePanelProps {
  medicationId: string;
  medicationName: string;
  onClose: () => void;
  onSaved: () => void;
}

export interface GpReviewCardProps {
  residentId: string;
  careHomeId?: string;
}
