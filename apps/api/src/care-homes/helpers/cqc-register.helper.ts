import type { CqcPublishedReport } from '@growthplug-care/shared-types';
import { CQC_PUBLIC_LOCATION_URL, CQC_TIMELINE_MAX_REPORTS } from '../constants/care-home.constants';
import type { CqcRegisterLocation } from '../interfaces/cqc-register.interface';

const dateOnly = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
};

/** The care home's page on the CQC website. Only the location ID's own characters are put in the address. */
export const publicReportsUrl = (locationId: string): string => `${CQC_PUBLIC_LOCATION_URL}/${encodeURIComponent(locationId)}/reports`;

/** The register's reports, newest first, each with somewhere to read it. Entries with no identifier are dropped. */
export function timelineFromLocation(location: CqcRegisterLocation, locationId: string): { reports: CqcPublishedReport[]; overallRating: string | null } {
  const reports = (Array.isArray(location.reports) ? location.reports : [])
    .map((entry): CqcPublishedReport | null => {
      const id = entry.linkId ?? entry.reportLinkId;
      if (!id || typeof id !== 'string') return null;
      return { id, reportDate: dateOnly(entry.reportDate), firstVisitDate: dateOnly(entry.firstVisitDate), reportType: typeof entry.reportType === 'string' ? entry.reportType : null, url: publicReportsUrl(locationId) };
    })
    .filter((entry): entry is CqcPublishedReport => !!entry)
    .sort((a, b) => (b.reportDate ?? '').localeCompare(a.reportDate ?? ''))
    .slice(0, CQC_TIMELINE_MAX_REPORTS);
  const rating = location.currentRatings?.overall?.rating;
  return { reports, overallRating: typeof rating === 'string' && rating.trim() ? rating.trim() : null };
}
