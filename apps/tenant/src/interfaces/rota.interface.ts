import type { AttendanceView, RotaShiftView, StaffContractView, TimesheetView, ShiftRequestKind } from '@growthplug-care/shared-types';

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
  actionLabel?: string;
}

export interface HandoverPanelProps {
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}

export type RotaView = 'day' | 'week' | 'month';

export interface PanelProps {
  onClose: () => void;
  onSaved: () => void;
}

export interface AbsencePanelProps extends PanelProps {
  careHomeId: string;
  /** Managers choose who the absence is for. */
  forOthers: boolean;
}

export interface AvailabilityPanelProps extends PanelProps {
  careHomeId: string;
}

export interface ShiftRequestPanelProps extends PanelProps {
  shift: RotaShiftView;
  kind: ShiftRequestKind;
}

export interface DecisionPanelProps extends PanelProps {
  title: string;
  summary: string;
  /** Given for a swap, so the manager can choose who takes the shift. */
  swapShift?: { careHomeId: string; proposedUserId: string | null; requestedById: string };
  decide: (data: Record<string, unknown>) => Promise<unknown>;
}

export interface CoverPanelProps extends PanelProps {
  shiftId: string;
  detail: string;
}

export interface SetupCardProps {
  careHomeId: string;
}

export interface MyRequestsSectionProps {
  /** Changes when something elsewhere on the page needs the lists reloaded. */
  refresh: number;
}

export interface CorrectionPanelProps extends PanelProps {
  attendance: AttendanceView;
  /** A manager entering times for someone else. */
  byManager: boolean;
}

export interface TimesheetPanelProps extends PanelProps {
  timesheet: TimesheetView;
  /** The person's own sheet, to review and submit. */
  own: boolean;
}

export interface TimesheetTableProps {
  rows: TimesheetView[];
  loading: boolean;
  showPerson: boolean;
  selected?: string[];
  onToggle?: (id: string) => void;
  onOpen: (timesheet: TimesheetView) => void;
}

export interface ContractRowProps {
  careHomeId: string;
  contract: StaffContractView;
}
