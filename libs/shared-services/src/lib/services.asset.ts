import type { ActivityView, AssetDetail, AssetStats, AssetSummary, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { ASSET_ENDPOINTS as E } from './api-endpoints.asset';

type Payload = Record<string, unknown>;

/** Typed calls for assets and premises. */
export function createAssetServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<AssetSummary>>(E.list, query),
    get: (id: string) => api.get<AssetDetail>(E.one(id)),
    create: (data: Payload) => api.post<AssetDetail>(E.list, data),
    update: (id: string, data: Payload) => api.patch<AssetDetail>(E.one(id), data),
    changeStatus: (id: string, status: string, reason?: string) => api.post<AssetDetail>(E.status(id), { status, reason }),
    stats: () => api.get<AssetStats>(E.stats),
    /** A CSV of the register for the current filters. */
    exportCsv: (query: Record<string, string> = {}) => {
      const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== ''));
      return api.download(params.size ? `${E.export}?${params.toString()}` : E.export);
    },
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
