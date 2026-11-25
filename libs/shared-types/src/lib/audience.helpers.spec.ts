import { matchesAudience, type AudienceSubject } from './audience.helpers';

const nurse: AudienceSubject = { jobTitle: 'Senior Nurse', departmentId: 'dep-1', roleKeys: ['staff_member'], careHomeIds: ['home-1'] };

describe('matchesAudience', () => {
  it('includes nobody when the audience is empty or missing', () => {
    expect(matchesAudience({}, nurse)).toBe(false);
    expect(matchesAudience(null, nurse)).toBe(false);
  });
  it('includes everyone for allStaff', () => expect(matchesAudience({ allStaff: true }, nurse)).toBe(true));
  it('matches job titles ignoring case', () => expect(matchesAudience({ jobTitles: ['senior nurse'] }, nurse)).toBe(true));
  it('matches departments, roles and homes', () => {
    expect(matchesAudience({ departmentIds: ['dep-1'] }, nurse)).toBe(true);
    expect(matchesAudience({ roleKeys: ['staff_member'] }, nurse)).toBe(true);
    expect(matchesAudience({ careHomeIds: ['home-1'] }, nurse)).toBe(true);
    expect(matchesAudience({ careHomeIds: ['home-2'], jobTitles: ['Cook'] }, nurse)).toBe(false);
  });
});
