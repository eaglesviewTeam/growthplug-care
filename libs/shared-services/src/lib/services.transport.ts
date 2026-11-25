import type {
  ActivityView,
  DriverOptions,
  ListQuery,
  Paginated,
  TransportBookingDetail,
  TransportBookingSummary,
  VehicleDetail,
  VehicleInspectionView,
  VehicleSummary,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { TRANSPORT_ENDPOINTS as E } from './api-endpoints.transport';

type Payload = Record<string, unknown>;

/** Typed calls for transport. */
export function createTransportServices(api: ApiClient) {
  return {
    drivers: (careHomeId?: string) => api.get<DriverOptions>(E.drivers, careHomeId ? { careHomeId } : undefined),
    vehicles: (query?: ListQuery) => api.get<Paginated<VehicleSummary>>(E.vehicles, query),
    vehicle: (id: string) => api.get<VehicleDetail>(E.vehicle(id)),
    createVehicle: (data: Payload) => api.post<VehicleDetail>(E.vehicles, data),
    updateVehicle: (id: string, data: Payload) => api.patch<VehicleDetail>(E.vehicle(id), data),
    inspections: (id: string, query?: ListQuery) => api.get<Paginated<VehicleInspectionView>>(E.inspections(id), query),
    recordInspection: (id: string, data: Payload) => api.post<VehicleDetail>(E.inspections(id), data),
    bookings: (query?: ListQuery) => api.get<Paginated<TransportBookingSummary>>(E.bookings, query),
    booking: (id: string) => api.get<TransportBookingDetail>(E.booking(id)),
    requestBooking: (data: Payload) => api.post<TransportBookingDetail>(E.bookings, data),
    updateBooking: (id: string, data: Payload) => api.patch<TransportBookingDetail>(E.booking(id), data),
    confirmBooking: (id: string, data: Payload) => api.post<TransportBookingDetail>(E.confirm(id), data),
    startBooking: (id: string, data: Payload) => api.post<TransportBookingDetail>(E.start(id), data),
    completeBooking: (id: string, data: Payload) => api.post<TransportBookingDetail>(E.complete(id), data),
    cancelBooking: (id: string, reason: string) => api.post<TransportBookingDetail>(E.cancel(id), { reason }),
    bookingActivity: (id: string) => api.get<ActivityView[]>(E.activity(id)),
    commentOnBooking: (id: string, body: string) => api.post<ActivityView[]>(E.activity(id), { body }),
  };
}
