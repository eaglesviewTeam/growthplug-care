export const CARE_APPROVAL_KINDS = ['FORM', 'PLAN', 'CHANGE_REQUEST', 'MONTHLY_REVIEW'] as const;
export type CareApprovalKind = (typeof CARE_APPROVAL_KINDS)[number];
export const CARE_APPROVAL_KIND_LABELS: Record<CareApprovalKind, string> = {
  FORM: 'Completed forms',
  PLAN: 'Draft care plans',
  CHANGE_REQUEST: 'Change requests',
  MONTHLY_REVIEW: 'Monthly reviews due',
};

export interface CareApprovalItem {
  id: string;
  kind: CareApprovalKind;
  title: string;
  residentName: string;
  careHomeName: string;
  requestedByName: string;
  requestedAt: string;
  link: string;
}

export interface CareChangeRequestView {
  id: string;
  carePlanId: string;
  description: string;
  status: 'OPEN' | 'ACCEPTED' | 'DECLINED';
  requestedByName: string;
  requestedAt: string;
  decidedByName: string | null;
  decisionNote: string | null;
}

export interface CareHomeCareSettings {
  careHomeId: string;
  allowCarePlanSelfApproval: boolean;
}
