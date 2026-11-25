import type { HomeScope, PermissionKey } from '@growthplug-care/shared-types';

/** Files attached to these records are readable only by people who may read the record itself. */
export const RESTRICTED_EVIDENCE_TYPE = 'SafeguardingCase';

/** A document version's file is read only through the documents endpoints, which apply the document's own access rules. */
export const DOCUMENT_EVIDENCE_TYPE = 'DocumentVersion';

/**
 * Which permission a person needs, in the file's home, to read a file linked to each kind of restricted record.
 * Linked types missing from this list are ordinary evidence.
 */
export const RESTRICTED_EVIDENCE_PERMISSIONS: Record<string, PermissionKey> = {
  SafeguardingCase: 'safeguarding:view',
  Resident: 'resident:view',
  CarePlan: 'clinical:view',
  ResidentAssessment: 'clinical:view',
};

/** The home scope a user holds for a permission, supplied by the caller (AccessService.scope). */
export type ScopeFor = (key: PermissionKey) => HomeScope;

/** Where-clause fragments that hide every restricted file the user may not read. `{}` when nothing is hidden. */
export function restrictedEvidenceVisibility(scopeFor: ScopeFor): { AND?: object[] } {
  const clauses: object[] = [];
  for (const [linkedEntityType, key] of Object.entries(RESTRICTED_EVIDENCE_PERMISSIONS)) {
    const scope = scopeFor(key);
    if (scope.all) continue;
    clauses.push({ OR: [{ linkedEntityType: null }, { linkedEntityType: { not: linkedEntityType } }, { careHomeId: { in: scope.homeIds } }] });
  }
  return clauses.length ? { AND: clauses } : {};
}

/** The list filter used by the generic evidence endpoint: every restricted-record rule, and no document files at all. */
export function evidenceVisibilityFilter(scopeFor: ScopeFor) {
  const restricted = restrictedEvidenceVisibility(scopeFor);
  return { AND: [...(restricted.AND ?? []), { OR: [{ linkedEntityType: null }, { linkedEntityType: { not: DOCUMENT_EVIDENCE_TYPE } }] }] };
}

/** The same rules for a single row already in memory. */
export function canReadEvidenceFor(row: { linkedEntityType: string | null; careHomeId: string | null }, scopeFor: ScopeFor): boolean {
  if (row.linkedEntityType === DOCUMENT_EVIDENCE_TYPE) return false;
  const key = row.linkedEntityType ? RESTRICTED_EVIDENCE_PERMISSIONS[row.linkedEntityType] : undefined;
  if (!key) return true;
  const scope = scopeFor(key);
  if (scope.all) return true;
  return !!row.careHomeId && scope.homeIds.includes(row.careHomeId);
}

// ── safeguarding-only forms, kept for existing callers ───────────────────────────────────────
const safeguardingOnly = (safeguardingScope: HomeScope): ScopeFor => (key) => (key === 'safeguarding:view' ? safeguardingScope : { all: true, homeIds: [] });

/**
 * Where-clause fragment for evidence lists and lookups: a safeguarding file is included only
 * in homes where the user holds safeguarding:view. Everything else is unaffected.
 */
export function restrictedEvidenceFilter(safeguardingScope: HomeScope): { AND?: object[] } {
  return restrictedEvidenceVisibility(safeguardingOnly(safeguardingScope));
}

/** The list filter used by the generic evidence endpoint: the safeguarding rule, and no document files at all. */
export function evidenceListFilter(safeguardingScope: HomeScope) {
  return evidenceVisibilityFilter(safeguardingOnly(safeguardingScope));
}

/** The same rule for a single row already in memory. */
export function canReadEvidence(row: { linkedEntityType: string | null; careHomeId: string | null }, safeguardingScope: HomeScope): boolean {
  return canReadEvidenceFor(row, safeguardingOnly(safeguardingScope));
}
