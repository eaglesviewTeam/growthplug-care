import type { Prisma } from '@growthplug-care/db';
import type { ImportColumnView, ImportEntity, RiskScoringModelInput } from '@growthplug-care/shared-types';

/** One row after the mapping has been applied: target field key → cell text. */
export type ImportValues = Record<string, string>;

export type ImportColumn = ImportColumnView;

/** Everything a row is checked against, loaded once per run. */
export interface ImportLookups {
  organisationId: string;
  importerId: string;
  regionIdByCode: Map<string, string>;
  homeIdByCode: Map<string, string>;
  userIdByEmail: Map<string, string>;
  roleIdByKey: Map<string, string>;
  departmentIdByName: Map<string, string>;
  complianceCategoryIdByName: Map<string, string>;
  incidentCategoryIdByName: Map<string, string>;
  documentCategoryIdByName: Map<string, string>;
  courseByCode: Map<string, { id: string; validityMonths: number | null }>;
  /** Duplicate keys of records that already exist, per entity. */
  existingKeys: Record<ImportEntity, Set<string>>;
  riskModel: RiskScoringModelInput;
}

export interface CommitRow {
  rowId: string;
  values: ImportValues;
}

export interface CommitContext {
  tx: Prisma.TransactionClient;
  lookups: ImportLookups;
  /** Allocates the next reference for a prefix, such as INC-2026-0007. */
  nextReference: (prefix: string) => Promise<string>;
}

export interface ImportDefinition {
  entity: ImportEntity;
  label: string;
  description: string;
  columns: ImportColumn[];
  /** Text that identifies the record for duplicate checks, or null when the row cannot be keyed yet. */
  duplicateKey: (values: ImportValues) => string | null;
  /** Sentences describing what is wrong with the row. Empty when it is fine. */
  validate: (values: ImportValues, lookups: ImportLookups) => string[];
  /** Checks that need the whole file, such as one template's rows agreeing with each other. One list of errors per row. */
  validateAcrossRows?: (rows: ImportValues[]) => string[][];
  /** Writes the rows and returns the id created for each row. */
  commit: (context: CommitContext, rows: CommitRow[]) => Promise<Map<string, string>>;
}

export const column = (key: string, label: string, required: boolean, description: string, example: string): ImportColumn => ({ key, label, required, description, example });
