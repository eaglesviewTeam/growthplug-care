import type { ImportStatus } from '@growthplug-care/shared-types';

/** Null when the person may approve or sign off, otherwise the reason they may not. */
export function approvalBlock(uploadedById: string, personId: string, action: 'approve' | 'sign off'): string | null {
  return uploadedById === personId ? `The person who uploaded a file cannot ${action} their own import. Ask a colleague.` : null;
}

const REJECTABLE: ImportStatus[] = ['UPLOADED', 'VALIDATED', 'STAGED', 'APPROVED', 'FAILED'];
export const canReject = (status: ImportStatus): boolean => REJECTABLE.includes(status);

/** Statuses in which the mapping may change and the file can be checked again. */
export const REVALIDATABLE_STATUSES: ImportStatus[] = ['UPLOADED', 'VALIDATED', 'STAGED', 'FAILED'];
