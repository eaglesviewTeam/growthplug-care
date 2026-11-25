import type { LinkedActionView, RiskLevel, SafeguardingDetail, SafeguardingPermissions, SafeguardingReferralStatus, SafeguardingStatus, SafeguardingSummary } from '@growthplug-care/shared-types';
import { reporterView } from './safeguarding-confidentiality.helper';
import { allowedTransitions } from './safeguarding-workflow.helper';

/** What the list and detail queries load alongside a case. */
export const SAFEGUARDING_INCLUDE = {
  careHome: { select: { name: true } },
  lead: { select: { displayName: true } },
  reporter: { select: { displayName: true } },
} as const;

interface CaseRow {
  id: string;
  reference: string;
  careHomeId: string;
  careHome: { name: string };
  concernCategory: string;
  individualName: string;
  individualReference: string | null;
  status: string;
  severity: string;
  referralStatus: string;
  isConfidential: boolean;
  raisedAt: Date;
  occurredAt: Date | null;
  description: string;
  protectiveActions: string | null;
  reporterId: string;
  reporter: { displayName: string };
  leadId: string | null;
  lead: { displayName: string } | null;
  riskAssessment: string | null;
  referralAgency: string | null;
  referralReference: string | null;
  referralDate: Date | null;
  referralNotes: string | null;
  investigationNotes: string | null;
  outcome: string | null;
  followUpActions: string | null;
  reviewDate: Date | null;
  closedAt: Date | null;
  closureComments: string | null;
}

const iso = (date: Date | null) => date?.toISOString() ?? null;

export function toSafeguardingSummary(row: CaseRow, today: Date): SafeguardingSummary {
  return {
    id: row.id,
    reference: row.reference,
    careHomeId: row.careHomeId,
    careHomeName: row.careHome.name,
    concernCategory: row.concernCategory,
    individualName: row.individualName,
    status: row.status as SafeguardingStatus,
    severity: row.severity as RiskLevel,
    referralStatus: row.referralStatus as SafeguardingReferralStatus,
    isConfidential: row.isConfidential,
    raisedAt: row.raisedAt.toISOString(),
    leadId: row.leadId,
    leadName: row.lead?.displayName ?? null,
    reviewDate: iso(row.reviewDate),
    isReviewDue: !!row.reviewDate && row.status !== 'CLOSED' && row.reviewDate < new Date(today.getTime() + 86_400_000),
  };
}

export interface DetailContext {
  today: Date;
  canSeeReporter: boolean;
  closedByName: string | null;
  linkedActions: LinkedActionView[];
  permissions: SafeguardingPermissions;
}

export function toSafeguardingDetail(row: CaseRow, context: DetailContext): SafeguardingDetail {
  return {
    ...toSafeguardingSummary(row, context.today),
    individualReference: row.individualReference,
    occurredAt: iso(row.occurredAt),
    description: row.description,
    protectiveActions: row.protectiveActions,
    ...reporterView({ isConfidential: row.isConfidential, reporterId: row.reporterId, reporterName: row.reporter.displayName }, context.canSeeReporter),
    riskAssessment: row.riskAssessment,
    referral: { status: row.referralStatus as SafeguardingReferralStatus, agency: row.referralAgency, reference: row.referralReference, date: iso(row.referralDate), notes: row.referralNotes },
    investigationNotes: row.investigationNotes,
    outcome: row.outcome,
    followUpActions: row.followUpActions,
    closedAt: iso(row.closedAt),
    closedByName: context.closedByName,
    closureComments: row.closureComments,
    allowedTransitions: allowedTransitions(row.status as SafeguardingStatus),
    linkedActions: context.linkedActions,
    permissions: context.permissions,
  };
}
