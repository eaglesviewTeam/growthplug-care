/** A concern as it is filled in before it is raised. */
export interface ConcernDraft {
  careHomeId: string;
  concernCategory: string;
  individualName: string;
  individualReference: string;
  occurredAt: string;
  description: string;
  protectiveActions: string;
  severity: string;
  isConfidential: boolean;
}

export interface ReferralDraft {
  status: string;
  agency: string;
  reference: string;
  referralDate: string;
  notes: string;
}
