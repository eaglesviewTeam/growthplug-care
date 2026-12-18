/** Which engine wrote an answer. `local` is the keyword-based fallback used when no AI key is configured. */
export const ASSISTANT_PROVIDERS = ['gemini', 'anthropic', 'local'] as const;
export type AssistantProviderName = (typeof ASSISTANT_PROVIDERS)[number];

export const ASSISTANT_REFERENCE_TYPES = ['DOCUMENT', 'REQUIREMENT', 'AUDIT', 'ACTION', 'REGISTER'] as const;
export type AssistantReferenceType = (typeof ASSISTANT_REFERENCE_TYPES)[number];

/** A record the assistant looked at, with a page the person can open to check it. */
export interface AssistantReference {
  type: AssistantReferenceType;
  id: string;
  reference: string;
  title: string;
  link: string;
}

export interface AssistantAnswer {
  answer: string;
  references: AssistantReference[];
  provider: AssistantProviderName;
  /** True for a generated management report: a draft for a person to edit, never saved as a record. */
  draft: boolean;
  remainingToday: number;
}

export interface AssistantHistoryItem {
  id: string;
  question: string;
  answer: string;
  references: AssistantReference[];
  provider: string;
  createdAt: string;
}

export const ASSISTANT_CAPABILITY_KEYS = [
  'SEARCH_POLICIES',
  'SUMMARISE_DOCUMENT',
  'EXPLAIN_REQUIREMENT',
  'SUMMARISE_FINDINGS',
  'RECURRING_FINDINGS',
  'OVERDUE_ACTIONS',
  'DRAFT_REPORT',
  'SUGGEST_ACTIONS',
] as const;
export type AssistantCapabilityKey = (typeof ASSISTANT_CAPABILITY_KEYS)[number];

export interface AssistantCapability {
  key: AssistantCapabilityKey;
  label: string;
  /** A ready-made question the person can send as it is or edit. */
  example: string;
}

export interface AssistantCapabilities {
  capabilities: AssistantCapability[];
  provider: AssistantProviderName;
  dailyLimit: number;
  remainingToday: number;
}

export const ASSISTANT_CAPABILITY_LIST: AssistantCapability[] = [
  { key: 'SEARCH_POLICIES', label: 'Find a policy', example: 'Which policy covers medication errors?' },
  { key: 'SUMMARISE_DOCUMENT', label: 'Summarise a document', example: 'Summarise the safeguarding policy for a new member of staff.' },
  { key: 'EXPLAIN_REQUIREMENT', label: 'Explain a requirement', example: 'Explain the fire safety requirement and how our homes are doing against it.' },
  { key: 'SUMMARISE_FINDINGS', label: 'Summarise audit findings', example: 'Summarise our audit findings from the last 90 days.' },
  { key: 'RECURRING_FINDINGS', label: 'Spot repeat problems', example: 'Which audit findings keep coming back?' },
  { key: 'OVERDUE_ACTIONS', label: 'Overdue actions', example: 'Summarise our overdue corrective actions.' },
  { key: 'DRAFT_REPORT', label: 'Draft a report', example: 'Draft a management report on our current compliance position.' },
  { key: 'SUGGEST_ACTIONS', label: 'Suggest actions', example: 'Suggest corrective actions for our recurring audit findings.' },
];
