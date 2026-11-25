import type { RiskLevel } from './enums.types';

// ── Evidence classification ──────────────────────────────────────────────────

export const CLASSIFICATION_STATUSES = ['SUGGESTED', 'ACCEPTED', 'REJECTED'] as const;
export type ClassificationStatusValue = (typeof CLASSIFICATION_STATUSES)[number];

/** Categories the classifier may suggest, alongside any category already used on stored evidence. */
export const EVIDENCE_CATEGORIES = [
  'Policy or procedure',
  'Training certificate',
  'Audit report',
  'Inspection or certificate',
  'Meeting minutes',
  'Risk assessment',
  'Maintenance or safety record',
  'Fire safety record',
  'Medication record',
  'Infection control record',
  'Staff record',
  'Insurance or contract',
  'Other',
] as const;

export interface EvidenceClassificationView {
  id: string;
  evidenceId: string;
  evidenceTitle: string;
  fileName: string;
  careHomeId: string | null;
  careHomeName: string | null;
  currentCategory: string | null;
  suggestedCategory: string | null;
  suggestedTitle: string | null;
  suggestedRequirementId: string | null;
  suggestedRequirementReference: string | null;
  suggestedRequirementTitle: string | null;
  /** 0 to 1. */
  confidence: number;
  status: ClassificationStatusValue;
  /** `rules` for the keyword scorer, or `anthropic:<model>` when Claude refined it. */
  provider: string;
  createdAt: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
}

export interface AcceptClassificationInput {
  /** Overrides the suggested category. */
  category?: string;
  title?: string;
  /** Also link the evidence to the matching requirement's assignment for its care home. */
  linkRequirement?: boolean;
}

// ── Regulatory change monitoring ─────────────────────────────────────────────

export const REGULATORY_STATUSES = ['NEW', 'REVIEWED', 'ACTIONED', 'DISMISSED'] as const;
export type RegulatoryStatusValue = (typeof REGULATORY_STATUSES)[number];

export interface RegulatoryAffectedRequirement {
  id: string;
  reference: string;
  title: string;
  categoryName: string;
  /** Number of care homes the requirement is assigned to. */
  assignmentCount: number;
  /** Matching score, 0 to 1. */
  score: number;
  matchedTerms: string[];
}

export interface RegulatoryUpdateSummary {
  id: string;
  title: string;
  source: string;
  sourceUrl: string | null;
  summary: string;
  publishedAt: string | null;
  effectiveDate: string | null;
  status: RegulatoryStatusValue;
  affectedCount: number;
  daysUntilEffective: number | null;
  createdAt: string;
}

export interface RegulatoryUpdateDetail extends RegulatoryUpdateSummary {
  body: string | null;
  impactSummary: string | null;
  affectedRequirements: RegulatoryAffectedRequirement[];
  reviewedByName: string | null;
  reviewedAt: string | null;
  /** `rules` or `anthropic:<model>`: how the impact was worked out the last time it was analysed. */
  analysisProvider: string | null;
}

export interface SaveRegulatoryUpdateInput {
  title: string;
  source: string;
  sourceUrl?: string;
  summary: string;
  body?: string;
  publishedAt?: string;
  effectiveDate?: string;
}

export interface RegulatoryImportResult {
  created: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

// ── Improvement plans ────────────────────────────────────────────────────────

export const IMPROVEMENT_PLAN_STATUSES = ['DRAFT', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type ImprovementPlanStatusValue = (typeof IMPROVEMENT_PLAN_STATUSES)[number];

export const IMPROVEMENT_PLAN_INPUTS = [
  'OVERDUE_ACTIONS',
  'RECURRING_FINDINGS',
  'COMPLIANCE_GAPS',
  'INCIDENT_THEMES',
  'COMPLAINT_THEMES',
  'INSIGHTS',
] as const;
export type ImprovementPlanInput = (typeof IMPROVEMENT_PLAN_INPUTS)[number];

export const IMPROVEMENT_PLAN_INPUT_LABELS: Record<ImprovementPlanInput, string> = {
  OVERDUE_ACTIONS: 'Open and overdue corrective actions',
  RECURRING_FINDINGS: 'Audit findings that keep coming back',
  COMPLIANCE_GAPS: 'Compliance requirements that are not met',
  INCIDENT_THEMES: 'Incident themes (counts only)',
  COMPLAINT_THEMES: 'Complaint themes (counts only)',
  INSIGHTS: 'Insights from the insights engine',
};

export interface ImprovementPlanLinkedAction {
  id: string;
  reference: string;
  status: string;
}

export interface ImprovementPlanStep {
  title: string;
  /** A role to suggest, never a named person. */
  ownerSuggestion: string;
  /** Days after the plan starts. */
  dueInDays: number;
  linkedReferences: string[];
  /** Corrective actions raised from this step. */
  actions?: ImprovementPlanLinkedAction[];
}

export interface ImprovementPlanGoal {
  title: string;
  measure: string;
  /** YYYY-MM-DD, or an empty string when none is set. */
  targetDate: string;
}

export interface ImprovementPlanContent {
  objective: string;
  rootCauses: string[];
  goals: ImprovementPlanGoal[];
  steps: ImprovementPlanStep[];
  risks: string[];
  successMeasures: string[];
}

export interface ImprovementPlanSummary {
  id: string;
  reference: string;
  title: string;
  scope: string | null;
  careHomeId: string | null;
  careHomeName: string | null;
  status: ImprovementPlanStatusValue;
  isGenerated: boolean;
  /** `template` or `anthropic:<model>` for generated plans. */
  provider: string | null;
  stepCount: number;
  stepsWithActions: number;
  actionsClosed: number;
  actionsTotal: number;
  targetDate: string | null;
  createdAt: string;
}

export interface ImprovementPlanDetail extends ImprovementPlanSummary {
  content: ImprovementPlanContent;
  sourceInsightIds: string[];
  ownerId: string | null;
  createdByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  permissions: { canEdit: boolean; canApprove: boolean; canCreateActions: boolean };
}

export interface GeneratePlanInput {
  careHomeId?: string;
  title?: string;
  inputs: ImprovementPlanInput[];
}

export interface CreatePlanActionsInput {
  stepIndexes: number[];
  careHomeId?: string;
  ownerId?: string;
}

// ── Management reports ───────────────────────────────────────────────────────

export const MANAGEMENT_REPORT_KEYS = [
  'monthly-management',
  'compliance-summary',
  'incident-and-risk',
  'workforce-and-training',
  'group-overview',
] as const;
export type ManagementReportKey = (typeof MANAGEMENT_REPORT_KEYS)[number];

export const MANAGEMENT_REPORT_PERIODS = ['last-30-days', 'last-quarter', 'year-to-date'] as const;
export type ManagementReportPeriod = (typeof MANAGEMENT_REPORT_PERIODS)[number];

export interface ManagementReportCatalogueItem {
  key: ManagementReportKey;
  title: string;
  description: string;
  /** False when the person holds none of the permissions the report draws on. */
  available: boolean;
}

export interface ManagementReportFigure {
  label: string;
  value: number | string;
  /** The page of the records behind the figure. */
  link?: string;
}

export interface ManagementReportSection {
  heading: string;
  body: string;
  figures: ManagementReportFigure[];
}

export interface ManagementReportReference {
  label: string;
  link: string;
}

export interface ManagementReportDraft {
  title: string;
  period: ManagementReportPeriod;
  scopeLabel: string;
  sections: ManagementReportSection[];
  references: ManagementReportReference[];
  /** `anthropic` when Claude wrote the narrative, `template` when the fixed wording was used. */
  provider: 'anthropic' | 'template';
  draft: true;
  generatedAt: string;
  remainingToday: number;
}

export interface DraftManagementReportInput {
  reportKey: ManagementReportKey;
  careHomeId?: string;
  period: ManagementReportPeriod;
}

export interface RenderReportPdfInput {
  title: string;
  scopeLabel: string;
  sections: ManagementReportSection[];
  references: ManagementReportReference[];
}

/** The PDF travels as base64 inside JSON so the shared API client needs no new download method. */
export interface RenderedReportPdf {
  fileName: string;
  contentBase64: string;
}

// ── Overview ─────────────────────────────────────────────────────────────────

export interface IntelligenceStats {
  evidenceSuggestions: number;
  regulatoryUpdatesNew: number;
  plansInProgress: number;
}

export interface IntelligenceCapabilities {
  /** `anthropic` when an API key is set, otherwise the rule-based fallback. */
  provider: 'anthropic' | 'rules';
  dailyReportLimit: number;
  remainingReportsToday: number;
}

export type { RiskLevel as IntelligenceRiskLevel };
