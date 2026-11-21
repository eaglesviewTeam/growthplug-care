import type { CorrectiveActionSource, RiskLevel } from '@growthplug-care/shared-types';

/** What a new action starts with when it is raised from a finding or a review. */
export interface ActionSeed {
  sourceType: CorrectiveActionSource;
  sourceId?: string;
  title?: string;
  careHomeId?: string;
  priority?: RiskLevel;
  /** Shown above the form so people know what the action is for. */
  sourceLabel?: string;
}

export type ActionDialogMode = 'assign' | 'progress' | 'submit' | 'verify' | 'reject' | 'close' | 'reopen' | 'cancel';
