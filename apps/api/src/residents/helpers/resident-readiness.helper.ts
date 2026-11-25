import type { ResidentReadiness } from '@growthplug-care/shared-types';

export interface ReadinessFacts {
  hasPreAdmissionAssessment: boolean;
  hasNextOfKin: boolean;
  gpName: string | null;
  hasMentalCapacityAssessment: boolean;
}

/** The checks to pass before admission. Each item says in plain words what is missing. */
export function buildReadiness(facts: ReadinessFacts): ResidentReadiness {
  const items: ResidentReadiness['items'] = [
    { key: 'preAdmissionAssessment', label: 'Pre-admission assessment recorded', met: facts.hasPreAdmissionAssessment },
    { key: 'nextOfKin', label: 'Next of kin added', met: facts.hasNextOfKin },
    { key: 'generalPractitioner', label: 'GP recorded', met: !!facts.gpName?.trim() },
    { key: 'mentalCapacity', label: 'Mental capacity assessment recorded', met: facts.hasMentalCapacityAssessment },
  ];
  return { items, ready: items.every((item) => item.met) };
}

/** Plain-language list of what is still missing, for the error message. */
export function missingReadiness(readiness: ResidentReadiness): string {
  return readiness.items.filter((item) => !item.met).map((item) => item.label.toLowerCase()).join(', ');
}

export const OVERRIDE_REASON_MIN_LENGTH = 10;

/** Whether admitting despite missing checks is allowed: the person must hold the close permission and say why. */
export function checkReadinessOverride(readiness: ResidentReadiness, options: { canOverride: boolean; overrideReason?: string | null }): string | null {
  if (readiness.ready) return null;
  const missing = missingReadiness(readiness);
  if (!options.canOverride) return `Before admission, add: ${missing}.`;
  const reason = options.overrideReason?.trim() ?? '';
  if (reason.length < OVERRIDE_REASON_MIN_LENGTH) return `Missing: ${missing}. To admit anyway, give a reason of at least ${OVERRIDE_REASON_MIN_LENGTH} characters.`;
  return null;
}
