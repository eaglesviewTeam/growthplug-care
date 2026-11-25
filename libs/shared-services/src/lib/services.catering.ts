import type {
  CateringStats,
  DietaryEntryView,
  KitchenCheckView,
  ListQuery,
  MealSchedule,
  MenuConflicts,
  MenuDetail,
  MenuSummary,
  Paginated,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CATERING_ENDPOINTS as E } from './api-endpoints.catering';

type Payload = Record<string, unknown>;

/** Typed calls for catering. */
export function createCateringServices(api: ApiClient) {
  return {
    stats: () => api.get<CateringStats>(E.stats),
    schedule: (query?: ListQuery) => api.get<MealSchedule>(E.schedule, query),
    dietary: (query?: ListQuery) => api.get<Paginated<DietaryEntryView>>(E.dietary, query),
    dietaryProfile: (residentId: string) => api.get<DietaryEntryView>(E.dietaryProfile(residentId)),
    saveDietaryProfile: (residentId: string, data: Payload) => api.put<DietaryEntryView>(E.dietaryProfile(residentId), data),
    kitchenChecks: (query?: ListQuery) => api.get<Paginated<KitchenCheckView>>(E.kitchenChecks, query),
    recordKitchenCheck: (data: Payload) => api.post<KitchenCheckView>(E.kitchenChecks, data),
    menus: (query?: ListQuery) => api.get<Paginated<MenuSummary>>(E.menus, query),
    menu: (id: string) => api.get<MenuDetail>(E.menu(id)),
    createMenu: (data: Payload) => api.post<MenuDetail>(E.menus, data),
    updateMenu: (id: string, data: Payload) => api.patch<MenuDetail>(E.menu(id), data),
    saveMenuItems: (id: string, items: Payload[]) => api.put<MenuDetail>(E.menuItems(id), { items }),
    publishMenu: (id: string) => api.post<MenuDetail>(E.publishMenu(id)),
    archiveMenu: (id: string) => api.post<MenuDetail>(E.archiveMenu(id)),
    menuConflicts: (id: string) => api.get<MenuConflicts>(E.menuConflicts(id)),
  };
}
