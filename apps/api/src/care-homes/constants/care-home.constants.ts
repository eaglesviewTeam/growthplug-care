/** The register of CQC-registered services. A subscription key from the CQC developer portal is needed to read it. */
export const CQC_API_DEFAULT_BASE_URL = 'https://api.service.cqc.org.uk/public/v1';
export const CQC_PUBLIC_LOCATION_URL = 'https://www.cqc.org.uk/location';
/** How long a fetched list is reused, so opening the page again does not call CQC again. */
export const CQC_CACHE_MILLISECONDS = 6 * 60 * 60 * 1000;
export const CQC_REQUEST_TIMEOUT_MILLISECONDS = 10_000;
export const CQC_CACHE_MAX_ENTRIES = 200;
/** Newest reports shown on the timeline. */
export const CQC_TIMELINE_MAX_REPORTS = 100;
/** The location ID looks like 1-115730648. */
export const CQC_LOCATION_ID_PATTERN = /^[0-9A-Za-z-]{4,40}$/;
export const BUDDY_NOTES_LIMIT = 200;
