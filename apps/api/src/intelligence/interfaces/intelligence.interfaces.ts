import type { ImprovementPlanContent } from '@growthplug-care/shared-types';

export interface JsonCompletion<T> {
  value: T;
  /** For example `gemini:gemini-2.5-pro`. */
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
