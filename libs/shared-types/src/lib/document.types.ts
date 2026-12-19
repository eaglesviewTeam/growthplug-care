import type { Audience } from './audience.helpers';
import type { ActivityView } from './platform-services.types';

export const DOCUMENT_KINDS = ['POLICY', 'PROCEDURE', 'CERTIFICATE', 'FORM', 'GUIDANCE', 'OTHER'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  POLICY: 'Policy',
  PROCEDURE: 'Procedure',
  CERTIFICATE: 'Certificate',
  FORM: 'Form',
  GUIDANCE: 'Guidance',
  OTHER: 'Other',
};

/** The lifecycle, in order. REVIEW_DUE, SUPERSEDED and ARCHIVED follow publication. */
export const DOCUMENT_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'REVIEW_DUE', 'SUPERSEDED', 'ARCHIVED'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_CONFIDENTIALITIES = ['GENERAL', 'RESTRICTED', 'CONFIDENTIAL'] as const;
export type DocumentConfidentiality = (typeof DOCUMENT_CONFIDENTIALITIES)[number];

export const DOCUMENT_CONFIDENTIALITY_LABELS: Record<DocumentConfidentiality, string> = {
  GENERAL: 'General: anyone who can see documents',
  RESTRICTED: 'Restricted: owner and people who edit documents',
  CONFIDENTIAL: 'Confidential: owner and document approvers',
};

export const DEFAULT_DOCUMENT_CATEGORIES = ['Policies', 'Procedures', 'Certificates', 'Forms', 'Guidance', 'Other'] as const;

export const ACKNOWLEDGEMENT_STATUSES = ['PENDING', 'ACKNOWLEDGED', 'SUPERSEDED', 'WAIVED'] as const;
export type AcknowledgementStatus = (typeof ACKNOWLEDGEMENT_STATUSES)[number];

/** How close a document's expiry or review date is. */
export type DocumentDateState = 'NONE' | 'OK' | 'SOON' | 'PAST';

export interface DocumentCategoryView {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  documentCount: number;
}

export interface DocumentVersionView {
  id: string;
  versionNumber: number;
  versionLabel: string;
  status: DocumentStatus;
  changeSummary: string | null;
  fileName: string | null;
  mimeType: string | null;
  hasFile: boolean;
  effectiveDate: string | null;
  reviewDate: string | null;
  expiryDate: string | null;
  submittedByName: string | null;
  submittedAt: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  decisionComments: string | null;
  publishedByName: string | null;
  publishedAt: string | null;
  supersededAt: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  reference: string;
  title: string;
  kind: DocumentKind;
  categoryId: string;
  categoryName: string;
  careHomeId: string | null;
  careHomeName: string | null;
  ownerId: string;
  ownerName: string;
  confidentiality: DocumentConfidentiality;
  status: DocumentStatus;
  currentVersionLabel: string | null;
  latestVersionLabel: string | null;
  effectiveDate: string | null;
  reviewDate: string | null;
  expiryDate: string | null;
  reviewState: DocumentDateState;
  expiryState: DocumentDateState;
  requiresAcknowledgement: boolean;
  /** Staff cannot acknowledge until they have read to the end of the policy text. */
  mustReadToEnd: boolean;
  /** Share of the people asked who have acknowledged the published version; null when nobody was asked. */
  acknowledgementPercent: number | null;
  updatedAt: string;
}

export interface DocumentPermissions {
  canEdit: boolean;
  canSubmit: boolean;
  canApprove: boolean;
  canReject: boolean;
  canPublish: boolean;
  canArchive: boolean;
  canExport: boolean;
  canSeeDownloads: boolean;
}

export interface DocumentDetail extends DocumentSummary {
  description: string | null;
  reviewFrequencyMonths: number | null;
  acknowledgementDueDays: number;
  audience: Audience;
  currentVersionId: string | null;
  versions: DocumentVersionView[];
  permissions: DocumentPermissions;
}

export interface DocumentDownloadView {
  id: string;
  versionId: string;
  versionLabel: string;
  userName: string;
  createdAt: string;
}

/** One person's row in the acknowledgement report. */
export interface AcknowledgementPerson {
  id: string;
  userId: string;
  userName: string;
  jobTitle: string | null;
  careHomeId: string | null;
  careHomeName: string | null;
  status: AcknowledgementStatus;
  dueDate: string;
  openedAt: string | null;
  acknowledgedAt: string | null;
  isOverdue: boolean;
}

export interface AcknowledgementHomeBreakdown {
  careHomeId: string | null;
  careHomeName: string;
  total: number;
  acknowledged: number;
  percent: number;
}

export interface AcknowledgementReport {
  documentId: string;
  versionId: string | null;
  versionLabel: string | null;
  total: number;
  acknowledged: number;
  outstanding: number;
  overdue: number;
  percent: number;
  byHome: AcknowledgementHomeBreakdown[];
  people: AcknowledgementPerson[];
}

/** A policy waiting to be read by the signed-in person. */
export interface MyAcknowledgementView {
  id: string;
  documentId: string;
  reference: string;
  title: string;
  versionLabel: string;
  status: AcknowledgementStatus;
  dueDate: string;
  isOverdue: boolean;
  openedAt: string | null;
  acknowledgedAt: string | null;
  hasFile: boolean;
  fileName: string | null;
  /** The person reached the end of the policy text, so the quiz is open to them. */
  readToEnd: boolean;
  /** The policy must be read to the end before it can be acknowledged. */
  readingRequired: boolean;
  /** The policy has text that can be shown on screen, so reading it to the end is possible and expected. */
  hasReadableText: boolean;
  /** When the person first passed the quiz: the "policy understood" badge. */
  quizPassedAt: string | null;
  quizBestPercent: number | null;
  /** A quiz is available for this policy, and it must be passed before the policy can be acknowledged. */
  quizRequired: boolean;
}

export interface OpenedAcknowledgement {
  hasFile: boolean;
  fileName: string | null;
  /** The extracted text, shown when there is no file to download (and as a quick read otherwise). */
  text: string | null;
  openedAt: string;
  readToEnd: boolean;
  readingRequired: boolean;
  quizRequired: boolean;
}

export interface DocumentStats {
  published: number;
  reviewsDue: number;
  expiringSoon: number;
  pendingApprovals: number;
  /** Across published documents that need acknowledgement; 100 when nobody has been asked. */
  acknowledgementCompletionPercent: number;
  outstandingAcknowledgements: number;
}

export interface DocumentDetailWithActivity {
  detail: DocumentDetail;
  activity: ActivityView[];
}
