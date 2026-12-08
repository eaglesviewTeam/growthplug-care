import type { CqcDomain } from './enums.types';

export const EVIDENCE_SUPPORT_TYPES = ['ComplianceRequirement', 'QualityStatement', 'Kloe', 'Regulation', 'Audit', 'CorrectiveAction', 'CqcAssessment'] as const;
export type EvidenceSupportType = (typeof EVIDENCE_SUPPORT_TYPES)[number];

export type EvidenceRegisterStatus = 'VERIFIED' | 'PENDING' | 'REJECTED' | 'EXPIRED';

/** One line of the central evidence register, with everything the evidence supports. */
export interface EvidenceRegisterRow {
  id: string;
  title: string;
  /** The type of evidence, such as a policy or an audit. */
  category: string | null;
  source: string;
  careHomeId: string | null;
  careHomeName: string | null;
  description: string | null;
  fileName: string;
  /** Set when it is a record from another part of the app rather than an uploaded file. */
  recordType: string | null;
  recordId: string | null;
  domains: CqcDomain[];
  links: Array<{ id: string; entityType: EvidenceSupportType; entityId: string; label: string }>;
  status: EvidenceRegisterStatus;
  evidenceDate: string | null;
  expiryDate: string | null;
  verifiedByName: string | null;
  uploadedByName: string;
  createdAt: string;
  mimeType: string;
  /** Which part of Compliance the evidence belongs to. */
  group: EvidenceGroup;
}

/** A record in another module (audit, policy, incident, complaint or training course) that can be used as evidence without uploading anything. */
export interface LinkableRecord {
  recordType: 'Audit' | 'Document' | 'Incident' | 'Complaint' | 'TrainingCourse';
  recordId: string;
  title: string;
  reference: string;
  source: string;
  careHomeId: string | null;
  alreadyEvidence: boolean;
}

/** The parts of Compliance evidence is filed under in Evidence Management. */
export const EVIDENCE_GROUPS = ['INSPECTION', 'AUDIT', 'FEEDBACK', 'OTHER'] as const;
export type EvidenceGroup = (typeof EVIDENCE_GROUPS)[number];

export const EVIDENCE_GROUP_LABELS: Record<EvidenceGroup, string> = { INSPECTION: 'Inspection evidence', AUDIT: 'Audit evidence', FEEDBACK: 'Feedback evidence', OTHER: 'Other evidence' };

/** Record types that file a piece of evidence under each group, whether it is linked to them or attached to them. */
export const EVIDENCE_GROUP_TYPES: Record<Exclude<EvidenceGroup, 'OTHER'>, string[]> = {
  INSPECTION: ['QualityStatement', 'Kloe', 'Regulation', 'ComplianceRequirement', 'CqcAssessment', 'ComplianceAssignment', 'ComplianceReview'],
  AUDIT: ['Audit'],
  FEEDBACK: ['Complaint', 'Compliment', 'Incident'],
};

/** How far ahead the dashboard looks for evidence that is about to expire. */
export const EVIDENCE_EXPIRING_SOON_DAYS = 30;

/** Types the browser can show inline, so evidence can be previewed without downloading it. */
export const PREVIEWABLE_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'text/plain'] as const;

/** Counts for the dashboard at the top of Evidence Management. */
export interface EvidenceRegisterStats {
  total: number;
  verified: number;
  pending: number;
  rejected: number;
  expired: number;
  /** Still in date but expiring within 30 days. */
  expiringSoon: number;
}
