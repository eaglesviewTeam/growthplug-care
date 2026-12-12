import type { StaffCheckType, StaffCheckView } from '@growthplug-care/shared-types';

export interface SaveCheckPanelProps {
  userId: string;
  personName: string;
  checkType: StaffCheckType;
  current: StaffCheckView;
  onClose: () => void;
  onSaved: () => void;
}
