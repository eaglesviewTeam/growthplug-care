import { hasPermission, homeScopeFor, type DocumentConfidentiality, type PermissionKey, type ResolvedAccess } from '@growthplug-care/shared-types';
import type { DocumentAccessSubject } from '../interfaces/document-row.interface';

/** Holding a permission for the document's home, or anywhere when the document covers the whole organisation. */
const holds = (access: ResolvedAccess, key: PermissionKey, careHomeId: string | null) => hasPermission(access, key, careHomeId);

/**
 * Whether a person may read a document. They need document:view for its home (or anywhere, for an
 * organisation-wide document), and restricted and confidential documents narrow that further.
 */
export function canReadDocument(access: ResolvedAccess, userId: string, document: DocumentAccessSubject): boolean {
  if (!holds(access, 'document:view', document.careHomeId)) return false;
  if (document.ownerId === userId) return true;
  return meetsConfidentiality(access, document.confidentiality, document.careHomeId);
}

function meetsConfidentiality(access: ResolvedAccess, confidentiality: DocumentConfidentiality, careHomeId: string | null): boolean {
  if (confidentiality === 'GENERAL') return true;
  if (confidentiality === 'RESTRICTED') return holds(access, 'document:edit', careHomeId);
  return holds(access, 'document:approve', careHomeId) || holds(access, 'document:configure', careHomeId);
}

/**
 * The same rule as a database filter, so a page of results never contains a document the person
 * could not open. Documents with no home need the permission anywhere.
 */
export function documentVisibilityWhere(access: ResolvedAccess, userId: string) {
  const view = homeScopeFor(access, 'document:view');
  const anywhere = view.all || view.homeIds.length > 0;
  if (!anywhere) return { id: { in: [] as string[] } };

  const scoped = (key: PermissionKey) => {
    const scope = homeScopeFor(access, key);
    if (scope.all) return {};
    if (!scope.homeIds.length) return { id: { in: [] as string[] } };
    return { OR: [{ careHomeId: { in: scope.homeIds } }, { careHomeId: null }] };
  };
  const either = (first: PermissionKey, second: PermissionKey) => ({ OR: [scoped(first), scoped(second)] });

  const homeLimit = view.all ? {} : { OR: [{ careHomeId: { in: view.homeIds } }, { careHomeId: null }] };
  return {
    AND: [
      homeLimit,
      {
        OR: [
          { confidentiality: 'GENERAL' as const },
          { ownerId: userId },
          { confidentiality: 'RESTRICTED' as const, ...scoped('document:edit') },
          { confidentiality: 'CONFIDENTIAL' as const, ...either('document:approve', 'document:configure') },
        ],
      },
    ],
  };
}

/** Who may see who downloaded a document: its owner and anyone who can export documents there. */
export function canSeeDownloadHistory(access: ResolvedAccess, userId: string, document: DocumentAccessSubject): boolean {
  return document.ownerId === userId || holds(access, 'document:export', document.careHomeId);
}

/** Whether a recipient may open the file of the version they were asked to read. */
export function canOpenAsRecipient(acknowledgement: { userId: string; status: string }, userId: string): boolean {
  return acknowledgement.userId === userId && acknowledgement.status !== 'SUPERSEDED';
}
