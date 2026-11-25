export const CLASSIFICATION_ENTITY = 'EvidenceClassification';
export const REGULATORY_ENTITY = 'RegulatoryUpdate';
export const PLAN_ENTITY = 'ImprovementPlan';
export const PLAN_REFERENCE_PREFIX = 'IMP';

export const SWEEP_CRON = '5 6 * * *';

/** Evidence linked to these record types is never classified, and its content never leaves the system. */
export const UNCLASSIFIED_EVIDENCE_TYPES = ['DocumentVersion', 'SafeguardingCase', 'Resident', 'CarePlan', 'ResidentAssessment'] as const;

export const EVIDENCE_UPLOADED_EVENT = 'evidence.uploaded';

/** Below this match score a requirement is not suggested for evidence. */
export const REQUIREMENT_MATCH_THRESHOLD = 0.34;
export const REGULATORY_MATCH_THRESHOLD = 0.3;
export const REGULATORY_MATCH_LIMIT = 15;
export const REQUIREMENT_CANDIDATES_FOR_AI = 15;
export const MATCHED_TERMS_SHOWN = 8;
export const MATCH_TEXT_LIMIT = 6000;

/** Reminder milestones for regulatory updates. */
export const NEW_UPDATE_REMINDER_DAYS = 7;
export const EFFECTIVE_SOON_DAYS = 30;

export const REGULATORY_IMPORT_MAX_ROWS = 200;
export const REGULATORY_IMPORT_MAX_CHARACTERS = 400_000;

export const AI_MAX_OUTPUT_TOKENS = 4096;
export const AI_TIMEOUT_MS = 90_000;
export const AI_MAX_RETRIES = 2;

/** Management reports a person may draft in a day. */
export const DAILY_REPORT_CAP = 10;
export const REPORTS_PER_MINUTE = 5;
/** Plans generated per minute per person. */
export const PLANS_PER_MINUTE = 5;

export const PLAN_STEP_DEFAULT_DUE_DAYS = 14;
export const PLAN_ACTION_TITLE_LENGTH = 160;
export const PLAN_RECURRING_FINDING_MINIMUM = 2;
export const PLAN_LOOKBACK_DAYS = 180;
export const PLAN_THEME_LIMIT = 5;

export const PERIOD_LABELS = {
  'last-30-days': 'the last 30 days',
  'last-quarter': 'the last 3 months',
  'year-to-date': 'the year so far',
} as const;

export const AI_REVIEW_NOTICE = 'AI can be wrong. Check every figure against the linked records before you use this.';
export const REGULATORY_REMINDER_TYPE = 'intelligence.regulatory';
export const EVIDENCE_SUGGESTION_TYPE = 'intelligence.evidence';
