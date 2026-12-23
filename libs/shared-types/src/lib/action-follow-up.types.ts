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

/** Where an action can say it came from: a report the care home already holds. */
export const ACTION_REFERENCE_SOURCE_TYPES = ['INSPECTION', 'CQC_ASSESSMENT', 'AUDIT_FINDING'] as const;
export type ActionReferenceSourceType = (typeof ACTION_REFERENCE_SOURCE_TYPES)[number];

/** One existing report, mock inspection or audit that can be picked as an action's reference. */
export interface ActionReferenceOption {
  /** The record's id when the action can be linked to it; null when only its reference is kept. */
  id: string | null;
  reference: string;
  /** What the person sees in the list, for example "INS-0003 · CQC inspection, 2026-03-02". */
  label: string;
}
