/** Requirement-level filters shared by the register, the score and the CQC rating. */
export interface RequirementFilterQuery {
  categoryId?: string;
  riskLevel?: string;
  cqcDomain?: string;
  frameworkId?: string;
  qualityStatementId?: string;
  kloeId?: string;
  regulationId?: string;
  /** Keeps requirements mapped to a CQC domain that currently has this indicative rating. */
  indicativeRating?: string;
}
