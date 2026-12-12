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

  it('blocks admission whenever something is missing, with no way round it', () => {
    const readiness = buildReadiness({ ...complete, hasPreAdmissionAssessment: false });
    expect(checkReadinessOverride(readiness)).toMatch(/Before admission/);
  });

  it('needs the DNACPR or authorisation document when one is in place', () => {
    expect(buildReadiness({ ...complete, needsSupportingDocument: true, hasSupportingDocument: false }).ready).toBe(false);
    expect(buildReadiness({ ...complete, needsSupportingDocument: true, hasSupportingDocument: true }).ready).toBe(true);
  });

  it('needs nothing more when ready', () => {
    expect(checkReadinessOverride(buildReadiness(complete))).toBeNull();
  });
});
