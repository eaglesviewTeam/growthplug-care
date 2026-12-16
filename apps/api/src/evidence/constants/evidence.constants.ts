export const ALLOWED_EVIDENCE_TYPES: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.ms-excel': ['xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'text/csv': ['csv'],
  'text/plain': ['txt'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

export const MAX_UPLOAD_BYTES = Number(process.env['MAX_UPLOAD_MB'] ?? 15) * 1024 * 1024;

/** Record types evidence can be attached to, with the permission needed to attach. */
export const EVIDENCE_LINK_TYPES = ['ComplianceAssignment', 'ComplianceReview', 'Audit', 'CorrectiveAction', 'Complaint', 'SafeguardingCase', 'Incident', 'Risk', 'TrainingRecord', 'Resident', 'CarePlan', 'ResidentAssessment', 'Asset', 'WorkOrder', 'ContinuityPlan', 'Vehicle', 'PurchaseOrder', 'BusinessContract', 'CqcAssessment', 'InspectionOutcome', 'Compliment', 'CareRecord', 'ShiftClocking', 'StaffForm'] as const;

/** Records that can carry attached files and web links, with the permission needed to see them. */
export const ATTACHABLE_RECORDS = {
  InspectionOutcome: { model: 'inspectionOutcome', viewPermission: 'compliance:view' },
  CorrectiveAction: { model: 'correctiveAction', viewPermission: 'correctiveAction:view' },
  Risk: { model: 'risk', viewPermission: 'risk:view' },
  Audit: { model: 'audit', viewPermission: 'audit:view' },
  CqcAssessment: { model: 'cqcAssessment', viewPermission: 'compliance:view' },
} as const;
export const ATTACHABLE_RECORD_TYPES = Object.keys(ATTACHABLE_RECORDS);
export const LINKED_URL_TITLE_LENGTH = 160;
