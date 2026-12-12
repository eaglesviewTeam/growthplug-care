import type { CareFormAssignmentHistoryEntry, CareFormAssignmentView, CareFormCategoryView, CareFormDetail, CareFormHistory, CareFormSummary, CareFormAnswers, CareFormDefinition, StaffFormDue, ListQuery, Paginated } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_FORM_ENDPOINTS as E } from './api-endpoints.care-form';

type Payload = Record<string, unknown>;

/** Typed calls for the care form builder. */
export function createCareFormServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<CareFormSummary>>(E.forms, query),
    get: (id: string) => api.get<CareFormDetail>(E.form(id)),
    create: (data: Payload) => api.post<CareFormDetail>(E.forms, data),
    update: (id: string, data: Payload) => api.patch<CareFormDetail>(E.form(id), data),
    assignments: {
      list: (query?: ListQuery) => api.get<Paginated<CareFormAssignmentView>>(E.assignments, query),
      create: (data: Payload) => api.post<CareFormAssignmentView>(E.assignments, data),
      update: (id: string, data: Payload) => api.patch<CareFormAssignmentView>(E.assignment(id), data),
      remove: (id: string) => api.delete(E.assignment(id)),
      history: (id: string) => api.get<CareFormAssignmentHistoryEntry[]>(E.assignmentHistory(id)),
    },
    staffForms: {
      mine: () => api.get<StaffFormDue[]>(E.myStaffForms),
      sheet: (assignmentId: string) => api.get<{ key: string; name: string; version: number; definition: CareFormDefinition }>(E.staffFormSheet(assignmentId)),
      submit: (assignmentId: string, answers: CareFormAnswers) => api.post<{ id: string }>(E.staffFormResponses(assignmentId), { answers }),
    },
    history: (id: string) => api.get<CareFormHistory>(E.history(id)),
    publish: (id: string) => api.post<CareFormDetail>(E.publish(id)),
    customise: (id: string, careHomeId: string) => api.post<CareFormDetail>(E.customise(id), { careHomeId }),
    hide: (id: string) => api.post<CareFormDetail>(E.hide(id)),
    show: (id: string) => api.post<CareFormDetail>(E.show(id)),
    remove: (id: string) => api.delete(E.form(id)),
    installDefaults: () => api.post<{ added: number }>(E.defaults),
    categories: (careHomeId?: string) => api.get<CareFormCategoryView[]>(E.categories, careHomeId ? { careHomeId } : undefined),
    createCategory: (data: Payload) => api.post<CareFormCategoryView[]>(E.categories, data),
    updateCategory: (id: string, data: Payload) => api.patch<CareFormCategoryView[]>(E.category(id), data),
    removeCategory: (id: string) => api.delete(E.category(id)),
  };
}
