import type {
  ActivityView,
  AssessmentDefinition,
  AssessmentDetail,
  AssessmentSummary,
  AssessmentWording,
  AssessmentWordingView,
  CareOversight,
  CareOversightItem,
  CareResidentRef,
  CarePlanDetail,
  CarePlanSummary,
  CarePlanUsage,
  CareStats,
  ListQuery,
  ReadingCategoryView,
  ObservationsRecorded,
  ObservationView,
  Paginated,
  ResidentCareSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_ENDPOINTS as E } from './api-endpoints.care';

type Payload = Record<string, unknown>;

/** Typed calls for care and clinical oversight. */
export function createCareServices(api: ApiClient) {
  return {
    oversight: (careHomeId?: string) => api.get<CareOversight>(E.oversight, careHomeId ? { careHomeId } : undefined),
    oversightItems: (query: ListQuery) => api.get<Paginated<CareOversightItem>>(E.oversightItems, query),
    stats: () => api.get<CareStats>(E.stats),
    assessmentWording: {
      list: () => api.get<AssessmentWordingView[]>(E.assessmentWording),
      save: (type: string, body: AssessmentWording) => api.put<AssessmentWordingView[]>(E.assessmentWordingFor(type), body),
      reset: (type: string) => api.delete<AssessmentWordingView[]>(E.assessmentWordingFor(type)),
    },
    assessmentTypes: () => api.get<{ notice: string; types: AssessmentDefinition[] }>(E.assessmentTypes),
    residents: (query?: ListQuery) => api.get<Paginated<CareResidentRef>>(E.residents, query),
    residentSummary: (residentId: string) => api.get<ResidentCareSummary>(E.residentSummary(residentId)),
    plans: {
      list: (query?: ListQuery) => api.get<Paginated<CarePlanSummary>>(E.plans, query),
      usage: (careHomeId?: string) => api.get<CarePlanUsage[]>(E.planUsage, careHomeId ? { careHomeId } : undefined),
      get: (id: string) => api.get<CarePlanDetail>(E.plan(id)),
      create: (data: Payload) => api.post<CarePlanDetail>(E.plans, data),
      update: (id: string, data: Payload) => api.patch<CarePlanDetail>(E.plan(id), data),
      submit: (id: string) => api.post<CarePlanDetail>(E.submitPlan(id)),
      approve: (id: string, data: Payload = {}) => api.post<CarePlanDetail>(E.approvePlan(id), data),
      review: (id: string, data: Payload) => api.post<CarePlanDetail>(E.reviewPlan(id), data),
      archive: (id: string, reason: string) => api.post<CarePlanDetail>(E.archivePlan(id), { reason }),
      newVersion: (id: string) => api.post<CarePlanDetail>(E.newPlanVersion(id)),
      activity: (id: string) => api.get<ActivityView[]>(E.planActivity(id)),
      comment: (id: string, body: string) => api.post<ActivityView[]>(E.planActivity(id), { body }),
    },
    assessments: {
      list: (query?: ListQuery) => api.get<Paginated<AssessmentSummary>>(E.assessments, query),
      get: (id: string) => api.get<AssessmentDetail>(E.assessment(id)),
      record: (data: Payload) => api.post<AssessmentDetail>(E.assessments, data),
    },
    readingCategories: {
      list: (careHomeId?: string) => api.get<ReadingCategoryView[]>(E.readingCategories, careHomeId ? { careHomeId } : undefined),
      create: (data: Payload) => api.post<ReadingCategoryView[]>(E.readingCategories, data),
      update: (id: string, data: Payload) => api.patch<ReadingCategoryView[]>(E.readingCategory(id), data),
      remove: (id: string) => api.delete(E.readingCategory(id)),
    },
    observations: {
      list: (query?: ListQuery) => api.get<Paginated<ObservationView>>(E.observations, query),
      record: (data: Payload) => api.post<ObservationsRecorded>(E.observations, data),
    },
  };
}
