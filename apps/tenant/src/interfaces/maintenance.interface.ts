export type WorkOrderDialogMode = 'assign' | 'hold' | 'complete' | 'verify' | 'reopen' | 'cancel';

/** What the step dialog collects; each step asks only for what it needs. */
export interface WorkOrderDialogForm {
  assigneeId: string;
  dueDate: string;
  text: string;
  labourHours: string;
  cost: string;
  returnAssetToService: boolean;
}

/** The fields of the report-a-fault form. */
export interface ReportFaultForm {
  careHomeId: string;
  assetId: string;
  title: string;
  location: string;
  description: string;
  priority: string;
}

export interface ScheduleFormValues {
  careHomeId: string;
  assetId: string;
  title: string;
  description: string;
  frequencyDays: string;
  nextDueAt: string;
  assigneeId: string;
  priority: string;
  checklist: string;
}
