import type { PermissionKey, ResidentStatus } from '@growthplug-care/shared-types';

export const RESIDENT_ENTITY = 'Resident';
export const RESIDENT_REFERENCE_PREFIX = 'RES';
export const RESIDENT_DETAIL_LINK = '/residents/detail/?id=';

/** The only words allowed in a notification, task or audit entry about a resident. The reference identifies who. */
export const RESIDENT_NOTIFICATION_TITLE = 'A resident record needs your attention';
export const RESIDENT_AUTHORISATION_NOTIFICATION_TITLE = 'A resident authorisation is due to expire';
export const RESIDENT_TASK_TITLE = 'Review a resident authorisation';

/** How many days ahead a deprivation of liberty authorisation shows as expiring. */
export const DOLS_WARNING_DAYS = 30;
export const DAY_MS = 86_400_000;

/** Rows per page of the access history and the record entries. */
export const RESIDENT_HISTORY_PAGE_SIZE = 50;

/** Longest the full-text search term may be. */
export const MAX_SEARCH_LENGTH = 80;

/** How many past room allocations the detail page returns. */
export const ALLOCATION_HISTORY_LIMIT = 30;

/** The permission needed to change an admission to each status. Admitting also allocates a bed, so it follows room assignment. */
export const TRANSITION_PERMISSIONS: Record<ResidentStatus, PermissionKey> = {
  ENQUIRY: 'resident:edit',
  ASSESSMENT: 'resident:edit',
  OFFERED: 'resident:edit',
  DECLINED: 'resident:edit',
  ADMITTED: 'resident:assign',
  ON_LEAVE: 'resident:edit',
  IN_HOSPITAL: 'resident:edit',
  DISCHARGED: 'resident:close',
  DECEASED: 'resident:close',
};

/** Statuses a record entry can still be added in: any, so families can be recorded as speaking to the home after discharge. */
export const ENTRY_ALLOWED_STATUSES: ResidentStatus[] = ['ENQUIRY', 'ASSESSMENT', 'OFFERED', 'ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED', 'DECLINED'];

/** Written to the access history, never the resident's own words. */
export const ACCESS_ACTIONS = [
  'VIEWED',
  'CREATED',
  'UPDATED',
  'STATUS_CHANGED',
  'ROOM_MOVED',
  'CONTACT_ADDED',
  'CONTACT_UPDATED',
  'CONTACT_REMOVED',
  'ENTRIES_VIEWED',
  'ENTRY_ADDED',
  'EVIDENCE_VIEWED',
  'EVIDENCE_DOWNLOADED',
  'EVIDENCE_ADDED',
  'ACTIVITY_VIEWED',
] as const;
export type ResidentAccessAction = (typeof ACCESS_ACTIONS)[number];

/** The evidence category that marks a file as the resident's photo. */
export const RESIDENT_PHOTO_CATEGORY = 'Photo';
