import type { ResidentReadiness } from '@growthplug-care/shared-types';

export interface ReadinessFacts {
  hasPreAdmissionAssessment: boolean;
  hasNextOfKin: boolean;
  gpName: string | null;
  hasMentalCapacityAssessment: boolean;
  /** A DNACPR or deprivation of liberty authorisation is in place, so a supporting document is needed. */
  needsSupportingDocument?: boolean;
  hasSupportingDocument?: boolean;
}

/** The checks to pass before admission. Each item says in plain words what is missing. */
export function buildReadiness(facts: ReadinessFacts): ResidentReadiness {
  const items: ResidentReadiness['items'] = [
    { key: 'preAdmissionAssessment', label: 'Pre-admission assessment recorded', met: facts.hasPreAdmissionAssessment },
    { key: 'nextOfKin', label: 'Next of kin added', met: facts.hasNextOfKin },
    { key: 'generalPractitioner', label: 'GP recorded', met: !!facts.gpName?.trim() },
    { key: 'mentalCapacity', label: 'Mental capacity assessment recorded', met: facts.hasMentalCapacityAssessment },
  ];
  if (facts.needsSupportingDocument) items.push({ key: 'supportingDocument', label: 'DNACPR or authorisation document uploaded', met: !!facts.hasSupportingDocument });
  return { items, ready: items.every((item) => item.met) };
}

/** Plain-language list of what is still missing, for the error message. */
export function missingReadiness(readiness: ResidentReadiness): string {
  return readiness.items.filter((item) => !item.met).map((item) => item.label.toLowerCase()).join(', ');
}

/** Admission is blocked until every check is met. There is no override: a place is only taken up once the pre-admission work is done. */
export function checkReadinessOverride(readiness: ResidentReadiness): string | null {
  return readiness.ready ? null : `Before admission, add: ${missingReadiness(readiness)}.`;
}
