import { matchesAudience, type AudienceSubject } from '@growthplug-care/shared-types';
import type { AssessableCourse } from '../interfaces/person-assessment.interface';

/** The courses a person must keep in date: active, mandatory, and aimed at someone like them. */
export function requiredCourses<T extends Pick<AssessableCourse, 'isActive' | 'isMandatory' | 'audience'>>(courses: T[], person: AudienceSubject): T[] {
  return courses.filter((course) => course.isActive && course.isMandatory && matchesAudience(course.audience, person));
}
