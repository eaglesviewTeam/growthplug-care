/** A page about a care home: its CQC page, carehomes.co.uk page, website, Google page or social media. */
export interface CareHomeLinkView {
  id: string;
  label: string;
  url: string;
}

export const CARE_HOME_LINK_LIMIT = 20;
/** Suggested labels offered while typing; any label can be used. */
export const CARE_HOME_LINK_LABEL_SUGGESTIONS = ['CQC page', 'carehomes.co.uk page', 'Website', 'Google page', 'Facebook', 'Instagram', 'LinkedIn', 'X (Twitter)'] as const;

export const BUDDY_CONTACT_CHANNELS = ['EMAIL', 'PHONE', 'MEETING', 'LETTER', 'OTHER'] as const;
export type BuddyContactChannel = (typeof BUDDY_CONTACT_CHANNELS)[number];
export const BUDDY_CONTACT_CHANNEL_LABELS: Record<BuddyContactChannel, string> = { EMAIL: 'Email', PHONE: 'Phone call', MEETING: 'Meeting', LETTER: 'Letter', OTHER: 'Other' };

/** One line in the log of what was sent to, or agreed with, the home's CQC inspection buddy. */
export interface CareHomeBuddyNoteView {
  id: string;
  occurredOn: string;
  channel: BuddyContactChannel;
  note: string;
  authorName: string;
  createdAt: string;
}

/** One published CQC report about a care home. */
export interface CqcPublishedReport {
  id: string;
  /** When the report was published. */
  reportDate: string | null;
  /** When the inspectors first visited. */
  firstVisitDate: string | null;
  /** For example "Location" or "Provider". */
  reportType: string | null;
  /** Where the report can be read. */
  url: string;
}

/**
 * What the CQC register says about a care home. NO_LOCATION_ID and NOT_CONNECTED explain what to do; UNAVAILABLE means
 * the register could not be reached just now. Only OK carries reports.
 */
export type CqcTimelineStatus = 'OK' | 'NO_LOCATION_ID' | 'NOT_CONNECTED' | 'UNAVAILABLE';

export interface CqcTimelineView {
  status: CqcTimelineStatus;
  careHomeName: string;
  locationId: string | null;
  /** The care home's page on the CQC website, when it has a location ID. */
  publicReportsUrl: string | null;
  /** Newest first. */
  reports: CqcPublishedReport[];
  /** The latest overall rating on the register, for example "Good". */
  overallRating: string | null;
  /** When the list was fetched from the register. */
  fetchedAt: string | null;
}
