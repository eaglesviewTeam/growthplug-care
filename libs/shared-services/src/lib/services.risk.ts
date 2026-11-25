import type {
  ActivityView,
  ListQuery,
  Paginated,
  RecalculateResult,
  RiskDetail,
  RiskHeatMap,
  RiskScoringModelInput,
  RiskScoringModelView,
  RiskStats,
  RiskSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { RISK_ENDPOINTS as E } from './api-endpoints.risk';

type Payload = Record<string, unknown>;

/** Typed calls for the risk register. */
export function createRiskServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<RiskSummary>>(E.list, query),
    get: (id: string) => api.get<RiskDetail>(E.one(id)),
    create: (data: Payload) => api.post<RiskDetail>(E.list, data),
    update: (id: string, data: Payload) => api.patch<RiskDetail>(E.one(id), data),
    markReviewed: (id: string, data: { nextReviewInDays?: number; comment?: string }) => api.post<RiskDetail>(E.review(id), data),
    changeStatus: (id: string, status: string, comment?: string) => api.post<RiskDetail>(E.status(id), { status, comment }),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    comment: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
    scoringModel: () => api.get<RiskScoringModelView>(E.scoringModel),
    saveScoringModel: (model: RiskScoringModelInput) => api.put<RiskScoringModelView>(E.scoringModel, model),
    recalculate: () => api.post<RecalculateResult>(E.recalculate),
    heatMap: (query?: ListQuery) => api.get<RiskHeatMap>(E.heatMap, query),
    stats: () => api.get<RiskStats>(E.stats),
  };
}
