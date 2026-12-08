export const RECORD_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const ACCOUNT_STATUSES = ['INVITED', 'ACTIVE', 'DEACTIVATED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const EMPLOYMENT_STATUSES = [
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'LEFT',
] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const SCOPE_TYPES = ['ORGANISATION', 'REGION', 'CARE_HOME'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const HOME_OPERATING_STATUSES = [
  'PRE_OPENING',
  'OPEN',
  'TEMPORARILY_CLOSED',
  'CLOSED',
] as const;
export type HomeOperatingStatus = (typeof HOME_OPERATING_STATUSES)[number];

export const HOME_REGISTRATION_STATUSES = [
  'PENDING',
  'REGISTERED',
  'SUSPENDED',
  'DEREGISTERED',
] as const;
export type HomeRegistrationStatus =
  (typeof HOME_REGISTRATION_STATUSES)[number];

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const COMPLIANCE_STATUSES = [
  'NOT_ASSESSED',
  'COMPLIANT',
  'PARTIALLY_COMPLIANT',
  'NON_COMPLIANT',
  'UNDER_REVIEW',
  'NOT_APPLICABLE',
  'EXPIRED',
] as const;
export type ComplianceStatus = (typeof COMPLIANCE_STATUSES)[number];

export const COMPLIANCE_FREQUENCIES = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'ANNUALLY',
  'AD_HOC',
] as const;
export type ComplianceFrequency = (typeof COMPLIANCE_FREQUENCIES)[number];

export const COMPLIANCE_SOURCES = [
  'CQC',
  'LEGISLATION',
  'INTERNAL_POLICY',
  'CONTRACTUAL',
  'OTHER',
] as const;
export type ComplianceSource = (typeof COMPLIANCE_SOURCES)[number];

/** The five CQC key questions. A compliance record maps to one or more of them. */
export const CQC_DOMAINS = ['SAFE', 'EFFECTIVE', 'CARING', 'RESPONSIVE', 'WELL_LED'] as const;
export type CqcDomain = (typeof CQC_DOMAINS)[number];

/** The four levels each domain is rated at. */
export const CQC_RATINGS = ['OUTSTANDING', 'GOOD', 'REQUIRES_IMPROVEMENT', 'INADEQUATE'] as const;
export type CqcRating = (typeof CQC_RATINGS)[number];

export const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'RETURNED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const TASK_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TYPES = [
  'COMPLIANCE_REVIEW',
  'COMPLIANCE_APPROVAL',
  'AUDIT',
  'CORRECTIVE_ACTION',
  'INCIDENT',
  'SAFEGUARDING',
  'RISK',
  'COMPLAINT',
  'DOCUMENT',
  'TRAINING',
  'CARE',
  'MAINTENANCE',
  'HOUSEKEEPING',
  'PROCUREMENT',
  'CONTINUITY',
  'TRANSPORT',
  'BUSINESS',
  'GENERAL',
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const SUBSCRIPTION_PACKAGES = [
  'GOVERNANCE_COMPLIANCE',
  'OPERATIONS',
  'FULL_PLATFORM',
] as const;
export type SubscriptionPackage = (typeof SUBSCRIPTION_PACKAGES)[number];

export const ORGANISATION_STATUSES = [
  'ACTIVE',
  'SUSPENDED',
  'ARCHIVED',
] as const;
export type OrganisationStatus = (typeof ORGANISATION_STATUSES)[number];
