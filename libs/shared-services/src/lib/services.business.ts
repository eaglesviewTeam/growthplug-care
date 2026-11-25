import type {
  ActivityView,
  BudgetLineView,
  BusinessStats,
  ContractView,
  FinanceOverview,
  ItAssetView,
  LicenceView,
  ListQuery,
  Paginated,
  RefreshActualsResult,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { BUSINESS_ENDPOINTS as E } from './api-endpoints.business';

type Payload = Record<string, unknown>;

/** Typed calls for business finance and IT. */
export function createBusinessServices(api: ApiClient) {
  return {
    stats: () => api.get<BusinessStats>(E.stats),
    overview: (query?: ListQuery) => api.get<FinanceOverview>(E.overview, query),
    budgets: (query?: ListQuery) => api.get<Paginated<BudgetLineView>>(E.budgets, query),
    createBudget: (data: Payload) => api.post<BudgetLineView>(E.budgets, data),
    updateBudget: (id: string, data: Payload) => api.patch<BudgetLineView>(E.budget(id), data),
    deleteBudget: (id: string) => api.delete(E.budget(id)),
    refreshBudgets: (data: Payload) => api.post<RefreshActualsResult>(E.refreshBudgets, data),
    contracts: (query?: ListQuery) => api.get<Paginated<ContractView>>(E.contracts, query),
    contract: (id: string) => api.get<ContractView>(E.contract(id)),
    createContract: (data: Payload) => api.post<ContractView>(E.contracts, data),
    updateContract: (id: string, data: Payload) => api.patch<ContractView>(E.contract(id), data),
    terminateContract: (id: string, reason: string) => api.post<ContractView>(E.terminateContract(id), { reason }),
    contractActivity: (id: string) => api.get<ActivityView[]>(E.contractActivity(id)),
    commentOnContract: (id: string, body: string) => api.post<ActivityView[]>(E.contractActivity(id), { body }),
    licences: (query?: ListQuery) => api.get<Paginated<LicenceView>>(E.licences, query),
    createLicence: (data: Payload) => api.post<LicenceView>(E.licences, data),
    updateLicence: (id: string, data: Payload) => api.patch<LicenceView>(E.licence(id), data),
    cancelLicence: (id: string) => api.delete(E.licence(id)),
    itAssets: (query?: ListQuery) => api.get<Paginated<ItAssetView>>(E.itAssets, query),
  };
}
