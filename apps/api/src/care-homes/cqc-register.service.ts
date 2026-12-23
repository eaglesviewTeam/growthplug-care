import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CqcTimelineView } from '@growthplug-care/shared-types';
import { CQC_API_DEFAULT_BASE_URL, CQC_CACHE_MAX_ENTRIES, CQC_CACHE_MILLISECONDS, CQC_LOCATION_ID_PATTERN, CQC_REQUEST_TIMEOUT_MILLISECONDS } from './constants/care-home.constants';
import { publicReportsUrl, timelineFromLocation } from './helpers/cqc-register.helper';
import type { CqcRegisterLocation } from './interfaces/cqc-register.interface';

interface CachedTimeline {
  fetchedAt: number;
  reports: CqcTimelineView['reports'];
  overallRating: string | null;
}

/**
 * Reads a care home's published reports from the CQC register. It needs CQC_API_SUBSCRIPTION_KEY (free from the CQC
 * developer portal). It never throws: with no key, no location ID or no answer the page explains what to do instead.
 */
@Injectable()
export class CqcRegisterService {
  private readonly logger = new Logger(CqcRegisterService.name);
  private readonly cache = new Map<string, CachedTimeline>();

  constructor(private readonly config: ConfigService) {}

  async timeline(careHome: { name: string; locationRegistration: string | null }): Promise<CqcTimelineView> {
    const locationId = careHome.locationRegistration?.trim() || null;
    const base = { careHomeName: careHome.name, locationId, publicReportsUrl: locationId && CQC_LOCATION_ID_PATTERN.test(locationId) ? publicReportsUrl(locationId) : null, reports: [], overallRating: null, fetchedAt: null };
    if (!locationId || !CQC_LOCATION_ID_PATTERN.test(locationId)) return { ...base, status: 'NO_LOCATION_ID' };
    const key = this.config.get<string>('CQC_API_SUBSCRIPTION_KEY');
    if (!key) return { ...base, status: 'NOT_CONNECTED' };

    const cached = this.cache.get(locationId);
    if (cached && Date.now() - cached.fetchedAt < CQC_CACHE_MILLISECONDS) return { ...base, status: 'OK', reports: cached.reports, overallRating: cached.overallRating, fetchedAt: new Date(cached.fetchedAt).toISOString() };

    const fetched = await this.fetchLocation(locationId, key);
    if (!fetched) return cached ? { ...base, status: 'OK', reports: cached.reports, overallRating: cached.overallRating, fetchedAt: new Date(cached.fetchedAt).toISOString() } : { ...base, status: 'UNAVAILABLE' };
    const { reports, overallRating } = timelineFromLocation(fetched, locationId);
    if (this.cache.size >= CQC_CACHE_MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
    const fetchedAt = Date.now();
    this.cache.set(locationId, { fetchedAt, reports, overallRating });
    return { ...base, status: 'OK', reports, overallRating, fetchedAt: new Date(fetchedAt).toISOString() };
  }

  private async fetchLocation(locationId: string, key: string): Promise<CqcRegisterLocation | null> {
    const baseUrl = (this.config.get<string>('CQC_API_BASE_URL') ?? CQC_API_DEFAULT_BASE_URL).replace(/\/+$/, '');
    try {
      const response = await fetch(`${baseUrl}/locations/${encodeURIComponent(locationId)}`, {
        headers: { 'Ocp-Apim-Subscription-Key': key, Accept: 'application/json' },
        signal: AbortSignal.timeout(CQC_REQUEST_TIMEOUT_MILLISECONDS),
      });
      if (!response.ok) {
        this.logger.warn(`CQC register answered ${response.status} for a location`);
        return null;
      }
      return (await response.json()) as CqcRegisterLocation;
    } catch (error) {
      this.logger.warn(`CQC register could not be reached: ${error instanceof Error ? error.name : 'error'}`);
      return null;
    }
  }
}
