/** The pieces of writing that AI can draft a first version of. */
export const AI_DRAFT_PURPOSES = [
  'ACTION_DESCRIPTION', 'ROOT_CAUSE', 'ACTION_PLAN', 'VERIFICATION',
  'CARE_PLAN_SUMMARY', 'CARE_PLAN_GOALS', 'CARE_PLAN_INTERVENTIONS', 'CARE_PLAN_RISKS',
  'FEEDBACK_RESPONSE', 'HANDOVER_NOTE', 'DAILY_NOTE', 'ACTIVITY_SUMMARY',
  'DRILL_STEPS', 'LESSON_WHAT_HAPPENED', 'LESSON_WHAT_WE_LEARNED', 'LESSON_WHAT_WE_WILL_CHANGE',
  'DOCUMENT_DESCRIPTION', 'DOCUMENT_CHANGE_SUMMARY', 'FORM_DESCRIPTION',
  'RISK_DESCRIPTION', 'RISK_CONTROLS', 'RISK_MITIGATION', 'AUDIT_SCOPE', 'AUDIT_INSTRUCTIONS', 'INSPECTION_SUMMARY',
  /** Any other box where a person writes. The server is told the name of the box. */
  'GENERAL',
] as const;
export type AiDraftPurpose = (typeof AI_DRAFT_PURPOSES)[number];

export const AI_DRAFT_PURPOSE_LABELS: Record<AiDraftPurpose, string> = {
  ACTION_DESCRIPTION: 'details',
  ROOT_CAUSE: 'root cause',
  ACTION_PLAN: 'action plan',
  VERIFICATION: 'how it will be verified',
  CARE_PLAN_SUMMARY: 'summary',
  CARE_PLAN_GOALS: 'goals',
  CARE_PLAN_INTERVENTIONS: 'steps for staff',
  CARE_PLAN_RISKS: 'risks',
  FEEDBACK_RESPONSE: 'reply',
  HANDOVER_NOTE: 'handover note',
  DAILY_NOTE: 'note',
  ACTIVITY_SUMMARY: 'summary',
  DRILL_STEPS: 'steps',
  LESSON_WHAT_HAPPENED: 'account of what happened',
  LESSON_WHAT_WE_LEARNED: 'lessons',
  LESSON_WHAT_WE_WILL_CHANGE: 'changes',
  DOCUMENT_DESCRIPTION: 'description',
  DOCUMENT_CHANGE_SUMMARY: 'summary of changes',
  FORM_DESCRIPTION: 'description',
  RISK_DESCRIPTION: 'risk description',
  RISK_CONTROLS: 'controls',
  RISK_MITIGATION: 'plan to reduce it',
  AUDIT_SCOPE: 'scope',
  AUDIT_INSTRUCTIONS: 'instructions',
  INSPECTION_SUMMARY: 'summary',
  GENERAL: 'text',
};

export interface AiDraftInput {
  purpose: AiDraftPurpose;
  /** What the writing is about, in a few words. */
  title: string;
  /** Anything already written about it. Never include the names of residents or staff. */
  details?: string;
  /** What the person asked for in their own words. Empty means write it fresh from the title. */
  instruction?: string;
  /** The name of the box being written in. Used with the GENERAL purpose. */
  fieldLabel?: string;
}

export interface AiDraftResult {
  text: string;
  provider: string;
  notice: string;
}
