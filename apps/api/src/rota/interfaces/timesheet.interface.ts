export interface TimesheetInput {
  scheduledMinutes: number;
  actualMinutes: number;
  /** Extra time below this is not treated as overtime. */
  overtimeThreshold: number;
  approvedOvertimeMinutes: number;
}

export interface TimesheetFigures {
  extraMinutes: number;
  payableMinutes: number;
}
