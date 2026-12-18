/** Which step a document's decision dialog is recording. */
export type DocumentDecisionMode = 'approve' | 'reject' | 'archive';

/** What the new-document form collects. */
export interface NewDocumentForm {
  title: string;
  description: string;
  kind: string;
  categoryId: string;
  careHomeId: string;
  ownerId: string;
  confidentiality: string;
  reviewFrequencyMonths: string;
  requiresAcknowledgement: boolean;
  mustReadToEnd: boolean;
  acknowledgementDueDays: string;
  allStaff: boolean;
  jobTitles: string;
  departmentIds: string[];
  roleKeys: string[];
  versionLabel: string;
  changeSummary: string;
  effectiveDate: string;
  reviewDate: string;
  expiryDate: string;
}

/** What the new-version form collects. */
export interface NewVersionForm {
  majorChange: boolean;
  versionLabel: string;
  changeSummary: string;
  effectiveDate: string;
  reviewDate: string;
  expiryDate: string;
}

/** The audience the form edits, before it is sent. */
export interface AudienceFormValue {
  allStaff: boolean;
  jobTitles: string;
  departmentIds: string[];
  roleKeys: string[];
}
