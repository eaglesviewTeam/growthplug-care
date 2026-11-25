import type { ComplaintDeadlineState } from '@growthplug-care/shared-types';

export interface DeadlineInput {
  status: string;
  acknowledgementDue: Date;
  acknowledgedAt: Date | null;
  responseDeadline: Date;
  responseSentAt: Date | null;
}

export interface DeadlineResult {
  state: ComplaintDeadlineState;
  next: 'ACKNOWLEDGEMENT' | 'RESPONSE' | null;
  nextDate: Date | null;
  daysRemaining: number | null;
}
