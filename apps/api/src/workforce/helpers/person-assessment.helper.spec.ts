import { assessPerson } from './person-assessment.helper';
import type { AssessableCourse, PersonAssessmentInput } from '../interfaces/person-assessment.interface';

const d = (value: string) => new Date(`${value}T00:00:00Z`);
const today = d('2026-06-01');
const course = (id: string): AssessableCourse => ({ id, code: id.toUpperCase(), name: `Course ${id}`, category: null, audience: { allStaff: true }, isActive: true, isMandatory: true });
const base = (overrides: Partial<PersonAssessmentInput> = {}): PersonAssessmentInput => ({
  courses: [course('fire'), course('moving')],
  subject: { jobTitle: null, departmentId: null, roleKeys: [], careHomeIds: [] },
  records: [],
  registrations: [],
  competencies: [],
  reviews: [{ type: 'SUPERVISION', occurredAt: d('2026-05-01'), nextDueAt: null }, { type: 'APPRAISAL', occurredAt: d('2026-01-01'), nextDueAt: null }],
  ...overrides,
});

describe('assessPerson', () => {
  it('flags missing and expired training as outstanding and non-compliant', () => {
    const result = assessPerson(base({ records: [{ id: 'r1', courseId: 'moving', completedAt: d('2025-01-01'), expiresAt: d('2026-01-01') }] }), today);
    expect(result.missing).toBe(1);
    expect(result.expired).toBe(1);
    expect(result.percent).toBe(0);
    expect(result.state).toBe('NON_COMPLIANT');
    expect(result.items.map((item) => item.state).sort()).toEqual(['EXPIRED', 'MISSING']);
  });

  it('is compliant when everything is in date', () => {
    const records = ['fire', 'moving'].map((courseId) => ({ id: courseId, courseId, completedAt: d('2026-03-01'), expiresAt: d('2027-03-01') }));
    const result = assessPerson(base({ records }), today);
    expect(result.state).toBe('COMPLIANT');
    expect(result.percent).toBe(100);
    expect(result.items).toEqual([]);
  });

  it('asks for attention when something is expiring or a review has never been recorded', () => {
    const records = ['fire', 'moving'].map((courseId) => ({ id: courseId, courseId, completedAt: d('2025-06-10'), expiresAt: d('2026-06-20') }));
    expect(assessPerson(base({ records }), today).state).toBe('ATTENTION');
    const noReviews = assessPerson(base({ courses: [], reviews: [] }), today);
    expect(noReviews.state).toBe('ATTENTION');
    expect(noReviews.items.map((item) => item.state)).toEqual(['NOT_RECORDED', 'NOT_RECORDED']);
  });

  it('treats an expired registration, overdue competency and overdue supervision as failing', () => {
    const result = assessPerson(
      base({
        courses: [],
        registrations: [{ body: 'NMC', expiresAt: d('2026-05-01') }],
        competencies: [{ competency: 'Medication', assessedAt: d('2025-01-01'), isCompetent: true, nextDueAt: d('2026-01-01') }],
        reviews: [{ type: 'SUPERVISION', occurredAt: d('2026-01-01'), nextDueAt: null }, { type: 'APPRAISAL', occurredAt: d('2026-01-01'), nextDueAt: null }],
      }),
      today,
    );
    expect(result.registrationState).toBe('OVERDUE');
    expect(result.competenciesOverdue).toBe(1);
    expect(result.supervisionState).toBe('OVERDUE');
    expect(result.state).toBe('NON_COMPLIANT');
  });

  it('judges a competency by its latest assessment only', () => {
    const result = assessPerson(
      base({
        courses: [],
        competencies: [
          { competency: 'Hoist use', assessedAt: d('2025-01-01'), isCompetent: false, nextDueAt: null },
          { competency: 'hoist use', assessedAt: d('2026-02-01'), isCompetent: true, nextDueAt: d('2027-02-01') },
        ],
      }),
      today,
    );
    expect(result.competenciesNotCompetent).toBe(0);
    expect(result.state).toBe('COMPLIANT');
  });
});
