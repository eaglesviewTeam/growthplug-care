'use client';

import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { useEffect, useState } from 'react';
import type { TrainingCourseView } from '@growthplug-care/shared-types';
import { SelectField } from '@growthplug-care/shared-ui';
import { services } from '../../lib/api';

interface CourseSelectProps {
  value: string;
  onChange: (value: string, course: TrainingCourseView | undefined) => void;
  error?: string;
}

/** Active courses only, since nothing new should be recorded against a retired one. */
export function CourseSelect({ value, onChange, error }: CourseSelectProps) {
  const [courses, setCourses] = useState<TrainingCourseView[]>([]);
  useEffect(() => {
    services.workforce.courses({ ...OPTIONS_QUERY, active: 'true' }).then((result) => setCourses(result.data)).catch(() => undefined);
  }, []);
  return (
    <SelectField
      label="Course"
      value={value}
      onChange={(next) => onChange(next, courses.find((course) => course.id === next))}
      options={courses.map((course) => ({ value: course.id, label: `${course.name} (${course.code})` }))}
      placeholder="Choose a course"
      error={error}
      required
    />
  );
}
