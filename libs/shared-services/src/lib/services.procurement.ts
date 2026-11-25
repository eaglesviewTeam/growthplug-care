import type {
  ActivityView,
  ListQuery,
  Paginated,
  ProcurementSpend,
  ProcurementStats,
  PurchaseOrderDetail,
  PurchaseOrderSummary,
  PurchaseRequestDetail,
  PurchaseRequestSummary,
  SupplierView,
} from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { PROCUREMENT_ENDPOINTS as E } from './api-endpoints.procurement';

type Payload = Record<string, unknown>;

/** Typed calls for procurement. */
export function createProcurementServices(api: ApiClient) {
  return {
    stats: () => api.get<ProcurementStats>(E.stats),
    spend: (query?: ListQuery) => api.get<ProcurementSpend>(E.spend, query),
    suppliers: (query?: ListQuery) => api.get<Paginated<SupplierView>>(E.suppliers, query),
    supplier: (id: string) => api.get<SupplierView>(E.supplier(id)),
    createSupplier: (data: Payload) => api.post<SupplierView>(E.suppliers, data),
    updateSupplier: (id: string, data: Payload) => api.patch<SupplierView>(E.supplier(id), data),
    approveSupplier: (id: string) => api.post<SupplierView>(E.approveSupplier(id)),
    suspendSupplier: (id: string, reason: string) => api.post<SupplierView>(E.suspendSupplier(id), { reason }),
    requests: (query?: ListQuery) => api.get<Paginated<PurchaseRequestSummary>>(E.requests, query),
    request: (id: string) => api.get<PurchaseRequestDetail>(E.request(id)),
    createRequest: (data: Payload) => api.post<PurchaseRequestDetail>(E.requests, data),
    updateRequest: (id: string, data: Payload) => api.patch<PurchaseRequestDetail>(E.request(id), data),
    submitRequest: (id: string) => api.post<PurchaseRequestDetail>(E.submitRequest(id)),
    approveRequest: (id: string, comments?: string) => api.post<PurchaseRequestDetail>(E.approveRequest(id), { comments }),
    rejectRequest: (id: string, comments: string) => api.post<PurchaseRequestDetail>(E.rejectRequest(id), { comments }),
    cancelRequest: (id: string, reason: string) => api.post<PurchaseRequestDetail>(E.cancelRequest(id), { reason }),
    requestActivity: (id: string) => api.get<ActivityView[]>(E.requestActivity(id)),
    commentOnRequest: (id: string, body: string) => api.post<ActivityView[]>(E.requestActivity(id), { body }),
    orders: (query?: ListQuery) => api.get<Paginated<PurchaseOrderSummary>>(E.orders, query),
    order: (id: string) => api.get<PurchaseOrderDetail>(E.order(id)),
    createOrder: (data: Payload) => api.post<PurchaseOrderDetail>(E.orders, data),
    updateOrder: (id: string, data: Payload) => api.patch<PurchaseOrderDetail>(E.order(id), data),
    sendOrder: (id: string, expectedAt?: string) => api.post<PurchaseOrderDetail>(E.sendOrder(id), { expectedAt }),
    cancelOrder: (id: string, reason: string) => api.post<PurchaseOrderDetail>(E.cancelOrder(id), { reason }),
    receiveOrder: (id: string, data: Payload) => api.post<PurchaseOrderDetail>(E.receiveOrder(id), data),
    orderActivity: (id: string) => api.get<ActivityView[]>(E.orderActivity(id)),
    commentOnOrder: (id: string, body: string) => api.post<ActivityView[]>(E.orderActivity(id), { body }),
  };
}
