export const REVIEW_OUTCOME_STATUSES = ['COMPLIANT', 'PARTIALLY_COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE'] as const;
/** Outcomes that must explain themselves. */
export const COMMENT_REQUIRED_STATUSES = ['PARTIALLY_COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE'];
export const RETURNED_REVIEW_DUE_DAYS = 3;
export const REVIEW_LEAD_DAYS = 7;
export const ESCALATE_AFTER_OVERDUE_DAYS = 7;
export const COMPLIANCE_ASSIGNMENT_ENTITY = 'ComplianceAssignment';
export const COMPLIANCE_REVIEW_ENTITY = 'ComplianceReview';
