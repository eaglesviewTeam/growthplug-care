import type { MedicationErrorView, MedicationStockView } from '@growthplug-care/shared-types';

export interface StockPanelProps {
  stock: MedicationStockView;
  onClose: () => void;
  onSaved: () => void;
}

export interface StartStockPanelProps {
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}

export interface ReportErrorPanelProps {
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}

export interface ReviewErrorPanelProps {
  report: MedicationErrorView;
  onClose: () => void;
  onSaved: () => void;
}
