import { requiredCourses } from './required-courses.helper';

const person = { jobTitle: 'Senior Nurse', departmentId: 'dep-1', roleKeys: ['staff_member'], careHomeIds: ['home-1'] };
const course = (overrides: object) => ({ isActive: true, isMandatory: true, audience: {}, ...overrides });

describe('requiredCourses', () => {
  it('keeps active mandatory courses aimed at the person', () => {
    const courses = [course({ id: 'all', audience: { allStaff: true } }), course({ id: 'nurses', audience: { jobTitles: ['senior nurse'] } }), course({ id: 'cooks', audience: { jobTitles: ['Cook'] } })];
    expect(requiredCourses(courses, person).map((entry) => (entry as unknown as { id: string }).id)).toEqual(['all', 'nurses']);
  });
  it('drops inactive and optional courses', () => {
    const courses = [course({ audience: { allStaff: true }, isActive: false }), course({ audience: { allStaff: true }, isMandatory: false })];
    expect(requiredCourses(courses, person)).toEqual([]);
  });
  it('ignores courses with an empty audience', () => expect(requiredCourses([course({})], person)).toEqual([]));
});
