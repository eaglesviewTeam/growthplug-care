import type { ActivityView, BenchmarkResponse, CorrectiveActionDetail, InsightDetail, InsightStats, InsightSummary, ListQuery, Paginated, PortfolioResponse, RiskDetail } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { INSIGHT_ENDPOINTS as E } from './api-endpoints.insight';

type Payload = Record<string, unknown>;

/** Typed calls for insights. */
export function createInsightServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<InsightSummary>>(E.list, query),
    get: (id: string) => api.get<InsightDetail>(E.one(id)),
    stats: () => api.get<InsightStats>(E.stats),
    benchmarks: (query?: ListQuery) => api.get<BenchmarkResponse>(E.benchmarks, query),
    refreshBenchmarks: () => api.post<{ snapshots: number }>(E.refreshBenchmarks),
    portfolio: () => api.get<PortfolioResponse>(E.portfolio),
    generate: () => api.post<{ created: number; updated: number; resolved: number }>(E.generate),
    acknowledge: (id: string) => api.post<InsightDetail>(E.acknowledge(id)),
    dismiss: (id: string, reason: string) => api.post<InsightDetail>(E.dismiss(id), { reason }),
    convertToAction: (id: string, data?: Payload) => api.post<CorrectiveActionDetail>(E.convertToAction(id), data ?? {}),
    acceptRisk: (id: string, data: Payload) => api.post<RiskDetail>(E.acceptRisk(id), data),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
