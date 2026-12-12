/** API paths for a resident's care journey. */
const resident = (residentId: string) => `/care/residents/${residentId}`;

export const CARE_JOURNEY_ENDPOINTS = {
  medicationList: '/care/medications',
  journey: (residentId: string) => `${resident(residentId)}/journey`,
  form: (residentId: string, formKey: string) => `${resident(residentId)}/forms/${formKey}`,
  responses: (residentId: string, formKey: string) => `${resident(residentId)}/forms/${formKey}/responses`,
  response: (id: string) => `/care/responses/${id}`,
  decide: (id: string) => `/care/responses/${id}/decide`,
  diagnoses: (residentId: string) => `${resident(residentId)}/diagnoses`,
  diagnosis: (residentId: string, id: string) => `${resident(residentId)}/diagnoses/${id}`,
  medications: (residentId: string) => `${resident(residentId)}/medications`,
  stopMedication: (residentId: string, id: string) => `${resident(residentId)}/medications/${id}/stop`,
} as const;
