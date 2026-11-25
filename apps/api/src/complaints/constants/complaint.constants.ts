export const COMPLAINT_ENTITY = 'Complaint';
export const COMPLAINT_REFERENCE_PREFIX = 'CMP';

/** The complainant is acknowledged within this many days of the complaint arriving. */
export const ACKNOWLEDGEMENT_DAYS = 3;
/** A written response is due this many days after the complaint arrived. */
export const RESPONSE_DAYS = 28;
/** A reopened complaint gets a fresh, shorter response deadline. */
export const REOPENED_RESPONSE_DAYS = 14;
/** A deadline this close counts as due soon. */
export const DUE_SOON_DAYS = 3;

export const DAY_MS = 86_400_000;

/** Statuses where the complaint is still being worked on, so deadlines count. */
export const OPEN_COMPLAINT_STATUSES = ['RECEIVED', 'ACKNOWLEDGED', 'ASSIGNED', 'INVESTIGATION', 'RESPONSE'] as const;
/** Statuses from which a complaint can be reopened. */
export const REOPENABLE_COMPLAINT_STATUSES = ['RESOLVED', 'CLOSED'] as const;
