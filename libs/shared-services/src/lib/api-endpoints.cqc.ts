/** API paths for the CQC area of Compliance: the framework catalogue and the indicative rating. */
export const CQC_ENDPOINTS = {
  performance: '/compliance/cqc/performance',
  frameworks: '/compliance/cqc/frameworks',
  framework: (id: string) => `/compliance/cqc/frameworks/${id}`,
  frameworkReset: (id: string) => `/compliance/cqc/frameworks/${id}/reset`,
  frameworkBulk: (id: string) => `/compliance/cqc/frameworks/${id}/bulk`,
  frameworkPlatform: (key: string) => `/compliance/cqc/frameworks/platform/${key}`,
  qualityStatementsReorder: '/compliance/cqc/quality-statements/reorder',
  kloesReorder: '/compliance/cqc/kloes/reorder',
  outcomes: '/compliance/cqc/outcomes',
  outcome: (id: string) => `/compliance/cqc/outcomes/${id}`,
  outcomeReadReport: (id: string) => `/compliance/cqc/outcomes/${id}/read-report`,
  outcomeArchive: (id: string) => `/compliance/cqc/outcomes/${id}/archive`,
  outcomeRestore: (id: string) => `/compliance/cqc/outcomes/${id}/restore`,
  assessableItems: '/compliance/cqc/assessments/assessable-items',
  assessmentStart: (id: string) => `/compliance/cqc/assessments/${id}/start`,
  assessmentDuplicate: (id: string) => `/compliance/cqc/assessments/${id}/duplicate`,
  assessmentReview: (id: string) => `/compliance/cqc/assessments/${id}/review`,
  assessmentItemAction: (id: string, itemId: string) => `/compliance/cqc/assessments/${id}/items/${itemId}/action`,
  questionEvidence: (id: string, itemId: string, index: number) => `/compliance/cqc/assessments/${id}/items/${itemId}/questions/${index}/evidence`,
  questionEvidenceLink: (id: string, itemId: string, index: number) => `/compliance/cqc/assessments/${id}/items/${itemId}/questions/${index}/evidence/link`,
  questionLinks: (id: string, itemId: string, index: number) => `/compliance/cqc/assessments/${id}/items/${itemId}/questions/${index}/links`,
  questionLink: (id: string, itemId: string, index: number, linkIndex: number) => `/compliance/cqc/assessments/${id}/items/${itemId}/questions/${index}/links/${linkIndex}`,
  questionEvidenceOne: (id: string, itemId: string, index: number, evidenceId: string) => `/compliance/cqc/assessments/${id}/items/${itemId}/questions/${index}/evidence/${evidenceId}`,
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
  methodologyRevert: (id: string) => `/compliance/cqc/methodology/${id}/revert`,
  regulationRevert: (id: string) => `/compliance/cqc/regulations/${id}/revert`,
  regulations: '/compliance/cqc/regulations',
  regulation: (id: string) => `/compliance/cqc/regulations/${id}`,
} as const;

/** API paths for the central evidence register. */
export const EVIDENCE_REGISTER_ENDPOINTS = {
  register: '/evidence/register',
  stats: '/evidence/register/stats',
  preview: (id: string) => `/evidence/${id}/preview`,
  records: '/evidence/records',
  fromRecord: '/evidence/from-record',
  links: (id: string) => `/evidence/${id}/links`,
  link: (id: string, linkId: string) => `/evidence/${id}/links/${linkId}`,
  details: (id: string) => `/evidence/${id}/details`,
} as const;

/** API paths for compliments, which sit next to complaints under Feedback. */
export const COMPLIMENT_ENDPOINTS = {
  list: '/compliments',
  one: (id: string) => `/compliments/${id}`,
};

/** API paths for lessons learned. */
export const LESSON_ENDPOINTS = {
  list: '/lessons-learned',
  one: (id: string) => `/lessons-learned/${id}`,
  share: (id: string) => `/lessons-learned/${id}/share`,
  themes: '/lessons-learned/themes',
};
