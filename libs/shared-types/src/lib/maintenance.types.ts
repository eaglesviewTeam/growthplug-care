import type { RiskLevel } from './enums.types';
import type { LinkedActionView } from './corrective-action.types';

export const WORK_ORDER_TYPES = ['PREVENTIVE', 'REACTIVE', 'INSPECTION'] as const;
export type WorkOrderType = (typeof WORK_ORDER_TYPES)[number];

export const WORK_ORDER_TYPE_LABELS: Record<WorkOrderType, string> = {
  PREVENTIVE: 'Planned maintenance',
  REACTIVE: 'Fault or repair',
  INSPECTION: 'Inspection',
};

/** In the order a job normally moves through them. */
export const WORK_ORDER_STATUSES = ['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_PARTS', 'COMPLETED', 'VERIFIED', 'CANCELLED'] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export const WORK_ORDER_STATUS_LABELS: Record<WorkOrderStatus, string> = {
  REPORTED: 'Reported',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  AWAITING_PARTS: 'Waiting for parts',
  COMPLETED: 'Completed',
  VERIFIED: 'Checked',
  CANCELLED: 'Cancelled',
};

/** The stepper shows these; waiting for parts is a pause inside "in progress". */
export const WORK_ORDER_STEPPER_STEPS: WorkOrderStatus[] = ['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED'];

export const OPEN_WORK_ORDER_STATUSES: WorkOrderStatus[] = ['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_PARTS'];

export const WORK_ORDER_PRIORITY_LABELS: Record<RiskLevel, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Urgent',
};

/** One line of an inspection or maintenance checklist, and the result recorded against it. */
export interface ChecklistItem {
  text: string;
  result: 'PASS' | 'FAIL' | null;
  note?: string;
  /** Reference of the work order or action raised for a failed item. */
  followUpReference?: string;
}

export interface MaintenanceScheduleView {
  id: string;
  careHomeId: string;
  careHomeName: string;
  assetId: string | null;
  assetName: string | null;
  title: string;
  description: string | null;
  frequencyDays: number;
  nextDueAt: string;
  assigneeId: string | null;
  assigneeName: string | null;
  checklist: Array<{ text: string }>;
  priority: RiskLevel;
  isActive: boolean;
  isDue: boolean;
}

export interface WorkOrderSummary {
  id: string;
  reference: string;
  type: WorkOrderType;
  careHomeId: string;
  careHomeName: string;
  assetId: string | null;
  assetName: string | null;
  title: string;
  location: string | null;
  priority: RiskLevel;
  status: WorkOrderStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  reportedByName: string;
  dueDate: string | null;
  isOverdue: boolean;
  createdAt: string;
}

export interface WorkOrderDetail extends WorkOrderSummary {
  description: string | null;
  scheduleId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  cost: number | null;
  labourHours: number | null;
  resolutionNotes: string | null;
  checklist: ChecklistItem[];
  inspectionPassed: boolean | null;
  supplierId: string | null;
  /** True when the asset is marked "in repair", so completing the job can offer to put it back in use. */
  assetInRepair: boolean;
  actions: LinkedActionView[];
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canVerify: boolean;
    /** The next steps this person may take now, decided by the server. */
    nextSteps: WorkOrderStatus[];
    canFollowUp: boolean;
  };
}

/** What a person who may only report faults gets back: their own reports, with progress. */
export interface WorkOrderReportView {
  id: string;
  reference: string;
  title: string;
  location: string | null;
  priority: RiskLevel;
  status: WorkOrderStatus;
  careHomeName: string;
  createdAt: string;
}

export interface WorkOrderCreated {
  id: string;
  reference: string;
}

export interface MaintenanceStats {
  open: number;
  overdue: number;
  highPriorityOpen: number;
  awaitingVerification: number;
  preventiveDueSoon: number;
}
