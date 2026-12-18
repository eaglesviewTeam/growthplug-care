import type { CqcDomain, RiskLevel } from './enums.types';

/** An improvement action the AI suggests from an inspection report. Nothing is saved until a person chooses it. */
export interface SuggestedReportAction {
  title: string;
  description: string;
  priority: RiskLevel;
  keyQuestion: CqcDomain | null;
  rootCause: string;
  actionPlan: string;
  verificationRequirements: string;
  /** Days from today by which it should be finished. */
  dueInDays: number;
}

export interface ReportFinding {
  keyQuestion: CqcDomain | null;
  /** What the report says needs fixing, or praises, in plain words. */
  points: string[];
}

/** What the AI read in an inspection report. */
export interface InspectionReportAnalysis {
  summary: string;
  findings: ReportFinding[];
  suggestedActions: SuggestedReportAction[];
  /** The files and notes the reading was based on. */
  sources: string[];
  provider: string;
  notice: string;
}
