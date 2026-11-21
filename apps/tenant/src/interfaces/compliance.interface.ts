export interface RequirementFormState {
  title: string;
  categoryId: string;
  requirementReference: string;
  description: string;
  source: string;
  sourceReference: string;
  frequency: string;
  riskLevel: string;
  effectiveDate: string;
  ownerId: string;
  evidenceRequired: string;
  notes: string;
  applicability: string;
  regionIds: string[];
  careHomeIds: string[];
}

export interface ReviewFormState {
  newStatus: string;
  comments: string;
  riskAssessment: string;
  reviewPeriod: string;
  evidenceIds: string[];
}
