import { hasPermission, type ResolvedAccess } from '@growthplug-care/shared-types';

export type AssistantDocumentConfidentiality = 'GENERAL' | 'RESTRICTED' | 'CONFIDENTIAL';

export interface DocumentAccessSubject {
  ownerId: string;
  confidentiality: AssistantDocumentConfidentiality;
  /** Null for a document that applies to the whole organisation. */
  careHomeId: string | null;
}

/**
 * Same rules as the document library, so the assistant never shows what the library would hide:
 * a home's document needs `document:view` in that home, an organisation-wide one needs it anywhere;
 * RESTRICTED also needs `document:edit` and CONFIDENTIAL needs `document:approve` or `document:configure`,
 * unless the person owns the document.
 */
export function canReadDocument(user: { id: string; access: ResolvedAccess }, document: DocumentAccessSubject): boolean {
  if (!hasPermission(user.access, 'document:view', document.careHomeId)) return false;
  if (document.ownerId === user.id) return true;
  if (document.confidentiality === 'RESTRICTED') return hasPermission(user.access, 'document:edit', document.careHomeId);
  if (document.confidentiality === 'CONFIDENTIAL') {
    return hasPermission(user.access, 'document:approve', document.careHomeId) || hasPermission(user.access, 'document:configure', document.careHomeId);
  }
  return true;
}
