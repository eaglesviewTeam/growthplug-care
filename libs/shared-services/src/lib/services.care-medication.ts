import type { DoseRecordView, GpReviewOverviewRow, MedicationChart, MedicationDueResponse, MedicationErrorView, MedicationGpReviewView, MedicationScheduleView, MedicationStockDetail, MedicationStockView } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_MEDICATION_ENDPOINTS as E } from './api-endpoints.care-medication';

type Payload = Record<string, unknown>;

/** Typed calls for the medication record. */
export function createCareMedicationServices(api: ApiClient) {
  return {
    due: (query?: { careHomeId?: string; residentId?: string; date?: string }) => api.get<MedicationDueResponse>(E.due, query),
    alerts: () => api.get<{ residentId: string; residentName: string; medicationName: string }[]>(E.alerts),
    witnesses: (careHomeId: string) => api.get<{ id: string; name: string }[]>(E.witnesses, { careHomeId }),
    schedules: (query?: { careHomeId?: string; residentId?: string }) => api.get<MedicationScheduleView[]>(E.schedules, query),
    saveSchedule: (body: Payload) => api.put<MedicationScheduleView>(E.schedules, body),
    record: (body: Payload) => api.post<{ record: DoseRecordView; warnings: string[] }>(E.doses, body),
    correct: (id: string, body: Payload) => api.post<DoseRecordView>(E.correct(id), body),
    chartPdf: (residentId: string, from: string, to: string) => api.download(`${E.chart(residentId)}.pdf?from=${from}&to=${to}`),
    gpReviews: (residentId: string) => api.get<MedicationGpReviewView[]>(E.gpReviews(residentId)),
    recordGpReview: (residentId: string, body: Payload) => api.post<MedicationGpReviewView>(E.gpReviews(residentId), body),
    stock: (query?: { careHomeId?: string; residentId?: string; controlledOnly?: string }) => api.get<MedicationStockView[]>(E.stock, query),
    stockDetail: (id: string) => api.get<MedicationStockDetail>(E.stockItem(id)),
    startStock: (body: Payload) => api.post<MedicationStockView>(E.stock, body),
    moveStock: (id: string, body: Payload) => api.post<MedicationStockDetail>(E.stockMove(id), body),
    errors: (query?: { careHomeId?: string; status?: string }) => api.get<MedicationErrorView[]>(E.errors, query),
    reportError: (body: Payload) => api.post<MedicationErrorView>(E.errors, body),
    reviewError: (id: string, body: Payload) => api.post<MedicationErrorView>(E.reviewError(id), body),
    gpReviewOverview: (careHomeId?: string) => api.get<GpReviewOverviewRow[]>(E.gpReviewOverview, careHomeId ? { careHomeId } : undefined),
    chart: (residentId: string, from: string, to: string) => api.get<MedicationChart>(E.chart(residentId), { from, to }),
  };
}
