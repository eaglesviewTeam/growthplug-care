import type {
  ActivityView,
  ListQuery,
  OccupancyRow,
  Paginated,
  ResidentAccessEntryView,
  ResidentContactView,
  ResidentCreated,
  ResidentDetail,
  ResidentEntryView,
  ResidentStats,
  ResidentSummary,
  RoomHistoryView,
  RoomView,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { RESIDENT_ENDPOINTS as E } from './api-endpoints.resident';

type Payload = Record<string, unknown>;

/** Typed calls for residents. */
export function createResidentServices(api: ApiClient) {
  return {
    list: (query?: ListQuery) => api.get<Paginated<ResidentSummary>>(E.list, query),
    get: (id: string) => api.get<ResidentDetail>(E.one(id)),
    create: (data: Payload) => api.post<ResidentCreated>(E.list, data),
    update: (id: string, data: Payload) => api.patch<ResidentDetail>(E.one(id), data),
    stats: (query?: ListQuery) => api.get<ResidentStats>(E.stats, query),
    occupancy: (query?: ListQuery) => api.get<OccupancyRow[]>(E.occupancy, query),
    transition: (id: string, data: Payload) => api.post<ResidentDetail>(E.transition(id), data),
    move: (id: string, data: Payload) => api.post<ResidentDetail>(E.move(id), data),
    rooms: (query?: ListQuery) => api.get<Paginated<RoomView>>(E.rooms, query),
    createRoom: (data: Payload) => api.post<RoomView>(E.rooms, data),
    updateRoom: (id: string, data: Payload) => api.patch<RoomView>(E.room(id), data),
    removeRoom: (id: string) => api.delete(E.room(id)),
    roomHistory: (id: string) => api.get<RoomHistoryView>(E.roomHistory(id)),
    addContact: (id: string, data: Payload) => api.post<ResidentContactView>(E.contacts(id), data),
    updateContact: (id: string, contactId: string, data: Payload) => api.patch<ResidentContactView>(E.contact(id, contactId), data),
    removeContact: (id: string, contactId: string) => api.delete(E.contact(id, contactId)),
    entries: (id: string, query?: ListQuery) => api.get<Paginated<ResidentEntryView>>(E.entries(id), query),
    addEntry: (id: string, data: Payload) => api.post<ResidentEntryView>(E.entries(id), data),
    accessHistory: (id: string, query?: ListQuery) => api.get<Paginated<ResidentAccessEntryView>>(E.accessHistory(id), query),
    activity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
  };
}
