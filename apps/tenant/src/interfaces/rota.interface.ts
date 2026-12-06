import type { RotaShiftView } from '@growthplug-care/shared-types';

export interface ShiftPanelProps {
  careHomeId: string;
  /** Given when changing an existing shift. */
  shift?: RotaShiftView;
  onClose: () => void;
  onSaved: () => void;
}

export interface ShiftListProps {
  rows: RotaShiftView[];
  showPerson: boolean;
  onOpen?: (shift: RotaShiftView) => void;
}

export interface HandoverPanelProps {
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}

export type RotaView = 'day' | 'week' | 'month';
