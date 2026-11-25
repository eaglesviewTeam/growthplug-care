import type { HomeScope } from '@growthplug-care/shared-types';

/** Files attached to these records are readable only by people who may read the record itself. */
export const RESTRICTED_EVIDENCE_TYPE = 'SafeguardingCase';

/** A document version's file is read only through the documents endpoints, which apply the document's own access rules. */
export const DOCUMENT_EVIDENCE_TYPE = 'DocumentVersion';

/**
 * Where-clause fragment for evidence lists and lookups: a safeguarding file is included only
 * in homes where the user holds safeguarding:view. Everything else is unaffected.
 */
export function restrictedEvidenceFilter(safeguardingScope: HomeScope): { AND?: object[] } {
  if (safeguardingScope.all) return {};
  return {
    AND: [
      {
        OR: [
          { linkedEntityType: null },
          { linkedEntityType: { not: RESTRICTED_EVIDENCE_TYPE } },
          { careHomeId: { in: safeguardingScope.homeIds } },
        ],
      },
    ],
  };
}

/** The list filter used by the generic evidence endpoint: the safeguarding rule, and no document files at all. */
export function evidenceListFilter(safeguardingScope: HomeScope) {
  const restricted = restrictedEvidenceFilter(safeguardingScope);
  return { AND: [...(restricted.AND ?? []), { OR: [{ linkedEntityType: null }, { linkedEntityType: { not: DOCUMENT_EVIDENCE_TYPE } }] }] };
}

/** The same rule for a single row already in memory. */
export function canReadEvidence(row: { linkedEntityType: string | null; careHomeId: string | null }, safeguardingScope: HomeScope): boolean {
  if (row.linkedEntityType === DOCUMENT_EVIDENCE_TYPE) return false;
  if (row.linkedEntityType !== RESTRICTED_EVIDENCE_TYPE) return true;
  if (safeguardingScope.all) return true;
  return !!row.careHomeId && safeguardingScope.homeIds.includes(row.careHomeId);
}
