/** 12 Dec 2026, in UTC, for wording that is stored and compared as text. */
export function formatUtcDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
