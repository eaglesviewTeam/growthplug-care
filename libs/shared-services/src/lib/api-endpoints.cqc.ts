/** API paths for the CQC area of Compliance: the framework catalogue and the indicative rating. */
export const CQC_ENDPOINTS = {
  performance: '/compliance/cqc/performance',
  frameworks: '/compliance/cqc/frameworks',
  framework: (id: string) => `/compliance/cqc/frameworks/${id}`,
  qualityStatements: '/compliance/cqc/quality-statements',
  qualityStatement: (id: string) => `/compliance/cqc/quality-statements/${id}`,
  kloes: '/compliance/cqc/kloes',
  statementVersions: (id: string) => `/compliance/cqc/quality-statements/${id}/versions`,
  kloeVersions: (id: string) => `/compliance/cqc/kloes/${id}/versions`,
  kloe: (id: string) => `/compliance/cqc/kloes/${id}`,
  overview: '/compliance/cqc/overview',
  report: '/compliance/cqc/report',
  frameworkSummary: '/compliance/cqc/frameworks/summary',
  regulationDetail: (id: string) => `/compliance/cqc/regulations/${id}`,
  assessments: '/compliance/cqc/assessments',
  assessment: (id: string) => `/compliance/cqc/assessments/${id}`,
  assessmentItem: (id: string, itemId: string) => `/compliance/cqc/assessments/${id}/items/${itemId}`,
  assessmentSubmit: (id: string) => `/compliance/cqc/assessments/${id}/submit`,
  assessmentApprove: (id: string) => `/compliance/cqc/assessments/${id}/approve`,
  assessmentReturn: (id: string) => `/compliance/cqc/assessments/${id}/return`,
  methodology: '/compliance/cqc/methodology',
  methodologyOne: (id: string) => `/compliance/cqc/methodology/${id}`,
  methodologyActivate: (id: string) => `/compliance/cqc/methodology/${id}/activate`,
  regulations: '/compliance/cqc/regulations',
  regulation: (id: string) => `/compliance/cqc/regulations/${id}`,
} as const;

/** API paths for the central evidence register. */
export const EVIDENCE_REGISTER_ENDPOINTS = {
  register: '/evidence/register',
  records: '/evidence/records',
  fromRecord: '/evidence/from-record',
  links: (id: string) => `/evidence/${id}/links`,
  link: (id: string, linkId: string) => `/evidence/${id}/links/${linkId}`,
  details: (id: string) => `/evidence/${id}/details`,
} as const;
