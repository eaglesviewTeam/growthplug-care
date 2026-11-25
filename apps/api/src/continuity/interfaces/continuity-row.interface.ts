import type { ContinuityPlanStatus } from '@growthplug-care/shared-types';

/** The part of a plan row the helpers need. */
export interface PlanRowFacts {
  status: ContinuityPlanStatus;
  ownerId: string;
  createdBy: unknown;
}

export interface PlanSiblingFacts {
  id: string;
  status: ContinuityPlanStatus;
  versionNumber: number;
}

export interface ApprovalDecision {
  ok: boolean;
  reason: string | null;
}

export interface CheckFacts {
  frequencyDays: number;
}

export interface CheckAdvance {
  lastCompletedAt: Date;
  nextDueAt: Date;
}
