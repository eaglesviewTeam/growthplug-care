import type { ImportEntity } from '@growthplug-care/shared-types';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;
export const IMPORT_AUDIT_ENTITY = 'ImportBatch';
/** The createdBy marker on every record the importer writes. */
export const IMPORT_CREATED_BY = { id: 'import', name: 'Data import' } as const;
/** The longest the all-or-nothing write of one batch may take. */
export const IMPORT_TRANSACTION_TIMEOUT_MS = 5 * 60 * 1000;
export const MAX_ERRORS_PER_ROW = 12;

/** Which entities should exist before another is imported. Missing references also show up as row errors. */
export const IMPORT_PREREQUISITES: Record<ImportEntity, ImportEntity[]> = {
  REGIONS: [],
  CARE_HOMES: ['REGIONS'],
  USERS: ['REGIONS', 'CARE_HOMES'],
  COMPLIANCE: ['CARE_HOMES', 'USERS'],
  AUDIT_TEMPLATES: [],
  ACTIONS: ['CARE_HOMES', 'USERS'],
  RISKS: ['CARE_HOMES', 'USERS'],
  INCIDENTS: ['CARE_HOMES', 'USERS'],
  COMPLAINTS: ['CARE_HOMES', 'USERS'],
  DOCUMENTS: ['CARE_HOMES', 'USERS'],
  TRAINING: ['USERS'],
};

/** Reference sequence prefixes, matching the modules that create the same records by hand. */
export const IMPORT_REFERENCE_PREFIXES = {
  compliance: 'COMP',
  action: 'ACT',
  risk: 'RSK',
  incident: 'INC',
  complaint: 'CMP',
  document: 'DOC',
} as const;

/** Leading characters spreadsheets read as a formula; exports are defused so a cell cannot run one. */
export const FORMULA_PREFIX = /^[=+\-@\t\r]/;
