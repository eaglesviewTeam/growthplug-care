import type { ImprovementPlanContent } from '@growthplug-care/shared-types';

/** The one SDK call the AI helper needs, so tests can pass a fake instead of the network. */
export interface IntelligenceMessagesClient {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      system: string;
      messages: Array<{ role: 'user'; content: string }>;
    }): Promise<{ stop_reason: string | null; content: Array<{ type: string; text?: string }> }>;
  };
}

export const INTELLIGENCE_MESSAGES_CLIENT = Symbol('INTELLIGENCE_MESSAGES_CLIENT');

export interface JsonCompletion<T> {
  value: T;
  /** For example `anthropic:claude-sonnet-5-5`. */
  label: string;
}

/** Counts and short category names only. Never names of residents, staff, safeguarding text or complaint narrative. */
export interface PlanEvidenceInputs {
  scopeLabel: string;
  overdueActions?: { total: number; overdue: number; highPriority: number; references: string[] };
  recurringFindings?: Array<{ title: string; count: number; homesAffected: number }>;
  complianceGaps?: { notCompliant: number; partiallyCompliant: number; notAssessed: number; topCategories: Array<{ name: string; count: number }>; references: string[] };
  incidentThemes?: Array<{ category: string; count: number }>;
  complaintThemes?: Array<{ category: string; count: number }>;
  insights?: Array<{ title: string; severity: string }>;
}

export interface GeneratedPlan {
  content: ImprovementPlanContent;
  provider: string;
}
