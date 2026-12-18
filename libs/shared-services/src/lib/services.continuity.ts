import type {
  ActivityView,
  ContinuityOverview,
  ContinuityPlanDetail,
  ContinuityPlanSummary,
  DrillPerson,
  MissedDrillRow,
  EmergencyView,
  ListQuery,
  Paginated,
  PreparednessCheckDetail,
  PreparednessCheckSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CONTINUITY_ENDPOINTS as E } from './api-endpoints.continuity';

type Payload = Record<string, unknown>;

/** Typed calls for business continuity. */
export function createContinuityServices(api: ApiClient) {
  return {
    overview: (careHomeId?: string) => api.get<ContinuityOverview>(E.overview, careHomeId ? { careHomeId } : undefined),
    emergency: (careHomeId: string) => api.get<EmergencyView>(E.emergency, { careHomeId }),
    plans: (query?: ListQuery) => api.get<Paginated<ContinuityPlanSummary>>(E.plans, query),
    plan: (id: string) => api.get<ContinuityPlanDetail>(E.plan(id)),
    createPlan: (data: Payload) => api.post<ContinuityPlanDetail>(E.plans, data),
    updatePlan: (id: string, data: Payload) => api.patch<ContinuityPlanDetail>(E.plan(id), data),
    saveContacts: (id: string, contacts: Payload[]) => api.put<ContinuityPlanDetail>(E.planContacts(id), { contacts }),
    approvePlan: (id: string, comments?: string) => api.post<ContinuityPlanDetail>(E.planApprove(id), { comments }),
    newPlanVersion: (id: string) => api.post<ContinuityPlanDetail>(E.planNewVersion(id)),
    archivePlan: (id: string, reason?: string) => api.post<ContinuityPlanDetail>(E.planArchive(id), { reason }),
    exercisePlan: (id: string, data: Payload) => api.post<ContinuityPlanDetail>(E.planExercise(id), data),
    planActivity: (id: string) => api.get<ActivityView[]>(E.planActivity(id)),
    commentOnPlan: (id: string, body: string) => api.post<ActivityView[]>(E.planActivity(id), { body }),
    checks: (query?: ListQuery) => api.get<Paginated<PreparednessCheckSummary>>(E.checks, query),
    check: (id: string) => api.get<PreparednessCheckDetail>(E.check(id)),
    createCheck: (data: Payload) => api.post<PreparednessCheckDetail>(E.checks, data),
    updateCheck: (id: string, data: Payload) => api.patch<PreparednessCheckDetail>(E.check(id), data),
    removeCheck: (id: string) => api.delete(E.check(id)),
    missedDrills: (query?: ListQuery) => api.get<MissedDrillRow[]>(E.missedDrills, query),
    checkPeople: (id: string) => api.get<DrillPerson[]>(E.checkPeople(id)),
    recordCheck: (id: string, data: Payload) => api.post<PreparednessCheckDetail>(E.checkRecords(id), data),
  };
}
