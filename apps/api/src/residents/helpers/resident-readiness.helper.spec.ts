import { buildReadiness, checkReadinessOverride, missingReadiness } from './resident-readiness.helper';

const complete = { hasPreAdmissionAssessment: true, hasNextOfKin: true, gpName: 'Dr Shah', hasMentalCapacityAssessment: true };

describe('admission readiness', () => {
  it('is ready when every check is met', () => {
    const readiness = buildReadiness(complete);
    expect(readiness.ready).toBe(true);
    expect(readiness.items).toHaveLength(4);
  });

  it('lists what is missing in plain words', () => {
    const readiness = buildReadiness({ ...complete, hasNextOfKin: false, gpName: '  ' });
    expect(readiness.ready).toBe(false);
    expect(missingReadiness(readiness)).toBe('next of kin added, gp recorded');
  });

  it('blocks admission when something is missing and the user cannot override', () => {
    const readiness = buildReadiness({ ...complete, hasPreAdmissionAssessment: false });
    expect(checkReadinessOverride(readiness, { canOverride: false })).toMatch(/Before admission/);
    expect(checkReadinessOverride(readiness, { canOverride: false, overrideReason: 'Urgent placement from hospital' })).toMatch(/Before admission/);
  });

  it('needs a real reason to override', () => {
    const readiness = buildReadiness({ ...complete, hasPreAdmissionAssessment: false });
    expect(checkReadinessOverride(readiness, { canOverride: true })).toMatch(/reason/);
    expect(checkReadinessOverride(readiness, { canOverride: true, overrideReason: 'short' })).toMatch(/reason/);
    expect(checkReadinessOverride(readiness, { canOverride: true, overrideReason: 'Urgent placement from hospital' })).toBeNull();
  });

  it('needs no override when ready', () => {
    expect(checkReadinessOverride(buildReadiness(complete), { canOverride: false })).toBeNull();
  });
});
