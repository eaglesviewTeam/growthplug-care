import type { RiskLevel } from './enums.types';

export const ACTION_CHECKLIST_KINDS = ['PLAN', 'VERIFICATION'] as const;
export type ActionChecklistKind = (typeof ACTION_CHECKLIST_KINDS)[number];

/** One step of an action's plan, or one thing the verifier will check. Ticking them moves the action's progress. */
export interface ActionChecklistItemView {
  id: string;
  kind: ActionChecklistKind;
  label: string;
  completed: boolean;
  completedAt: string | null;
  completedByName: string | null;
}

/** A person an action can name, filtered to the care home the action is for. */
export interface ActionPersonView {
  id: string;
  displayName: string;
}

export type ActionPersonRole = 'owner' | 'manager' | 'staff';

export interface ActionSlaRuleView {
  riskLevel: RiskLevel;
  days: number;
  /** True while the organisation has not changed it from the built-in days. */
  isDefault: boolean;
}

export interface ActionSlaView {
  rules: ActionSlaRuleView[];
}
