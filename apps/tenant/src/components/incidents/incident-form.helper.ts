import type { IncidentDetail } from '@growthplug-care/shared-types';
import type { IncidentFormValues } from '../../interfaces/incident.interface';

/** `2026-11-25T14:30` in the person's own time zone, as a datetime-local input wants it. */
export function toLocalInput(value: Date): string {
  const shifted = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

export function emptyIncidentForm(careHomeId: string): IncidentFormValues {
  return {
    careHomeId,
    kind: 'INCIDENT',
    categoryId: '',
    title: '',
    incidentAt: toLocalInput(new Date()),
    location: '',
    description: '',
    severity: 'MEDIUM',
    immediateActions: '',
    injuryDetails: '',
    potentialConsequences: '',
    peopleInvolved: [],
    witnesses: [],
    externalNotifications: [],
  };
}

export function formFromIncident(detail: IncidentDetail): IncidentFormValues {
  return {
    careHomeId: detail.careHomeId,
    kind: detail.kind,
    categoryId: detail.categoryId,
    title: detail.title,
    incidentAt: toLocalInput(new Date(detail.incidentAt)),
    location: detail.location ?? '',
    description: detail.description,
    severity: detail.severity,
    immediateActions: detail.immediateActions ?? '',
    injuryDetails: detail.injuryDetails ?? '',
    potentialConsequences: detail.potentialConsequences ?? '',
    peopleInvolved: detail.peopleInvolved,
    witnesses: detail.witnesses,
    externalNotifications: detail.externalNotifications,
  };
}

/** The request body for reporting or editing. Blank optional text is left out. */
export function payloadFromForm(form: IncidentFormValues, includeHome: boolean): Record<string, unknown> {
  const optional = (value: string) => (value.trim() ? value.trim() : undefined);
  return {
    ...(includeHome ? { careHomeId: form.careHomeId } : {}),
    kind: form.kind,
    categoryId: form.categoryId,
    title: form.title.trim(),
    incidentAt: new Date(form.incidentAt).toISOString(),
    location: optional(form.location),
    description: form.description.trim(),
    severity: form.severity,
    immediateActions: optional(form.immediateActions),
    injuryDetails: optional(form.injuryDetails),
    potentialConsequences: optional(form.potentialConsequences),
    peopleInvolved: form.peopleInvolved.filter((entry) => entry.name.trim()),
    witnesses: form.witnesses.filter((entry) => entry.name.trim()),
    externalNotifications: form.externalNotifications.filter((entry) => entry.agency.trim()),
  };
}
