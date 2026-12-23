/** The kinds of record the search bar looks through. */
export const SEARCH_GROUPS = ['DOCUMENT', 'ACTION', 'AUDIT', 'INCIDENT', 'COMPLAINT', 'RISK', 'RESIDENT', 'CARE_HOME'] as const;
export type SearchGroup = (typeof SEARCH_GROUPS)[number];
export const SEARCH_GROUP_LABELS: Record<SearchGroup, string> = {
  DOCUMENT: 'Policies and documents', ACTION: 'Actions', AUDIT: 'Audits', INCIDENT: 'Incidents', COMPLAINT: 'Complaints', RISK: 'Risks', RESIDENT: 'Residents', CARE_HOME: 'Care homes',
};

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 80;
/** Results shown for each kind of record. */
export const SEARCH_RESULTS_PER_GROUP = 5;

export interface SearchHit {
  id: string;
  title: string;
  /** A reference, home or status, to tell similar results apart. */
  subtitle: string;
  /** The page that opens it, with a trailing slash. */
  href: string;
}

export interface SearchGroupResult {
  group: SearchGroup;
  hits: SearchHit[];
}

export interface SearchResults {
  query: string;
  /** Only the kinds the person may see, and only those with a match. */
  groups: SearchGroupResult[];
}
