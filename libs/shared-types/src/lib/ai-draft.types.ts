/** The pieces of an action that AI can draft a first version of. */
export const AI_DRAFT_PURPOSES = ['ACTION_DESCRIPTION', 'ROOT_CAUSE', 'ACTION_PLAN', 'VERIFICATION'] as const;
export type AiDraftPurpose = (typeof AI_DRAFT_PURPOSES)[number];

export const AI_DRAFT_PURPOSE_LABELS: Record<AiDraftPurpose, string> = {
  ACTION_DESCRIPTION: 'details',
  ROOT_CAUSE: 'root cause',
  ACTION_PLAN: 'action plan',
  VERIFICATION: 'how it will be verified',
};

export interface AiDraftInput {
  purpose: AiDraftPurpose;
  /** What needs to be put right. */
  title: string;
  /** Anything already written about it. Never include the names of residents or staff. */
  details?: string;
}

export interface AiDraftResult {
  text: string;
  provider: string;
  notice: string;
}
