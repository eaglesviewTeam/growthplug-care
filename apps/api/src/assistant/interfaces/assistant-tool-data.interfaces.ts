/** The shapes the tools return as `data`, read by the local provider. */
export interface ToolDocumentHit {
  reference: string;
  title: string;
  kind: string;
  version?: string;
  excerpt: string;
  reviewDate: string | null;
}

export interface ToolDocumentSearchData { documents: ToolDocumentHit[]; note?: string }
export interface ToolDocumentData { reference: string; title: string; version?: string; text: string | null; note?: string; error?: string }

export interface ToolRequirementData {
  reference: string;
  title: string;
  category: string;
  frequency: string;
  riskLevel: string;
  description: string | null;
  evidenceRequired: string | null;
  homes: Array<{ careHome: string; status: string; nextReviewDate: string | null }>;
  error?: string;
}

export interface ToolScoreData { score: number; applicable: number; careHomes: number; breakdown: Record<string, number>; error?: string }

export interface ToolFindingsData {
  totalInPeriod: number;
  findings: Array<{ reference: string; title: string; severity: string; careHome: string; audit: string }>;
  error?: string;
}

export interface ToolRecurringData {
  periodDays: number;
  recurring: Array<{ title: string; severity: string; timesRaised: number; careHomesAffected: number; mostRecentAudit: string }>;
  error?: string;
}

export interface ToolOverdueData {
  totalOverdue: number;
  actions: Array<{ reference: string; title: string; priority: string; careHome: string; daysOverdue: number; hasOwner: boolean }>;
  error?: string;
}

export interface ToolIncidentData {
  periodDays: number;
  incidents: { byStatus: Record<string, number>; bySeverity: Record<string, number>; byCategory: Record<string, number> } | string;
  complaints: { byStatus: Record<string, number> } | string;
  error?: string;
}
