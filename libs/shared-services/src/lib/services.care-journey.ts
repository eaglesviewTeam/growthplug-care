import type { CareFormAnswers, CareJourney, CareResponseDetail, ListQuery, MedicationRegisterRow, Paginated, ResidentFormSheet } from '@growthplug-care/shared-types';
import type { ApiClient } from './api-client.types';
import { CARE_JOURNEY_ENDPOINTS as E } from './api-endpoints.care-journey';

type Payload = Record<string, unknown>;

/** Typed calls for a resident's care journey. */
export function createCareJourneyServices(api: ApiClient) {
  return {
    medicationList: (query?: ListQuery) => api.get<Paginated<MedicationRegisterRow>>(E.medicationList, query),
    get: (residentId: string) => api.get<CareJourney>(E.journey(residentId)),
    setApplies: (residentId: string, formKey: string, applies: boolean) => api.put<CareJourney>(E.form(residentId, formKey), { applies }),
    sheet: (residentId: string, formKey: string) => api.get<ResidentFormSheet>(E.form(residentId, formKey)),
    submit: (residentId: string, formKey: string, answers: CareFormAnswers) => api.post<CareResponseDetail>(E.responses(residentId, formKey), { answers }),
    response: (id: string) => api.get<CareResponseDetail>(E.response(id)),
    decide: (id: string, data: Payload) => api.post<CareResponseDetail>(E.decide(id), data),
    saveDiagnosis: (residentId: string, data: Payload, id?: string) => (id ? api.patch<CareJourney>(E.diagnosis(residentId, id), data) : api.post<CareJourney>(E.diagnoses(residentId), data)),
    addMedication: (residentId: string, data: Payload) => api.post<CareJourney>(E.medications(residentId), data),
    stopMedication: (residentId: string, id: string, reason: string) => api.post<CareJourney>(E.stopMedication(residentId, id), { reason }),
  };
}
