import type { IncidentExternalNotification, IncidentPerson, IncidentWitness } from '@growthplug-care/shared-types';

/** What the report form holds while it is being filled in. Dates are text so the inputs stay controlled. */
export interface IncidentFormValues {
  careHomeId: string;
  kind: string;
  categoryId: string;
  title: string;
  incidentAt: string;
  location: string;
  description: string;
  severity: string;
  immediateActions: string;
  injuryDetails: string;
  potentialConsequences: string;
  peopleInvolved: IncidentPerson[];
  witnesses: IncidentWitness[];
  externalNotifications: IncidentExternalNotification[];
}

/** The steps that ask the person for something before they go ahead. */
export type IncidentDialogMode = 'triage' | 'investigation' | 'approve' | 'return' | 'close';
