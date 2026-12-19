export const DOCUMENT_ENTITY = 'Document';
export const ACKNOWLEDGEMENT_ENTITY = 'DocumentAcknowledgement';
export const DOCUMENT_REFERENCE_PREFIX = 'DOC';
/** Evidence rows that hold a version's file. Never readable through the generic evidence endpoints. */
export { DOCUMENT_EVIDENCE_TYPE } from '../../evidence/helpers/restricted-evidence.helper';

/** A review or expiry date inside this many days counts as "soon". */
export const DOCUMENT_DATE_SOON_DAYS = 30;
/** Characters of file text kept for search and the assistant. */
export const EXTRACTED_TEXT_LIMIT = 200_000;
/** Characters of text returned to a person opening a policy in the browser. */
export const OPEN_TEXT_LIMIT = EXTRACTED_TEXT_LIMIT;
/** Overdue acknowledgements are escalated once they have been overdue this long. */
export const ACKNOWLEDGEMENT_ESCALATE_AFTER_DAYS = 3;
export const DAY_MILLISECONDS = 86_400_000;

export const DOCUMENT_ACKNOWLEDGEMENT_TITLE = 'A policy needs your acknowledgement';
export const DOCUMENT_ACKNOWLEDGEMENT_LINK = '/documents/acknowledgements/';

/** Statuses in which the document is the live, readable version. */
export const LIVE_DOCUMENT_STATUSES = ['PUBLISHED', 'REVIEW_DUE'] as const;
/** Statuses where a version can still be changed. */
export const EDITABLE_VERSION_STATUSES = ['DRAFT'] as const;
